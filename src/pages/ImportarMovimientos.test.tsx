import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { huchasApi } from '@/lib/finance'
import { importacionApi, type Pareja } from '@/lib/importarCsv'
import { renderApp } from '@/test/render'
import ImportarMovimientos from './ImportarMovimientos'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    cuentas: async () => [
      { id: 1, nombreCuenta: 'Revolut', saldo: 1000, tipo: 'CORRIENTE', cerradaEl: null },
      { id: 2, nombreCuenta: 'BBVA', saldo: 500, tipo: 'CORRIENTE', cerradaEl: null },
      { id: 3, nombreCuenta: 'Caixa', saldo: 0, tipo: 'CORRIENTE', cerradaEl: null },
    ],
    categorias: async () => [
      { id: 5, nombre: 'Comida', tipo: 'GASTO', color: null },
      { id: 6, nombre: 'Nómina', tipo: 'INGRESO', color: null },
    ],
  },
  huchasApi: { resumen: vi.fn() },
}))
vi.mock('@/lib/importarCsv', () => ({ importacionApi: { leer: vi.fn(), importar: vi.fn(), olvidar: vi.fn() } }))
const csv = vi.mocked(importacionApi)
const huchas = vi.mocked(huchasApi)

const resumen = (...nombres: string[]) => ({
  huchas: nombres.map((nombre, i) => ({ id: i + 10, cuentaId: 1, cuentaNombre: 'Revolut', nombre, archivadaEl: null, todaLaCuenta: false })),
  cuentas: [1, 2].map((id) => ({ id, nombre: '', saldo: 1000, enHuchas: 0, libre: 1000, paraHuchas: true })),
}) as unknown as Awaited<ReturnType<typeof huchasApi.resumen>>
const m = (linea: number, descripcion: string, importe: number, mas = {}) => ({ linea, fecha: '2026-12-01', descripcion, importe, deHucha: false, posibleRepetido: false, parejas: [] as Pareja[], recordada: null, ...mas })
const JAPON = 'Al Pocket EUR Japón (Viajes) desde EUR'

beforeEach(() => {
  vi.clearAllMocks()
  huchas.resumen.mockResolvedValue(resumen('Japón (Viajes)'))
  csv.importar.mockResolvedValue({ importados: 1 })
})
async function leer(...movimientos: ReturnType<typeof m>[]) {
  csv.leer.mockResolvedValue({ movimientos, avisos: [] })
  abrir('/i?cuenta=1')
  await userEvent.upload(await screen.findByLabelText('Archivos CSV'), new File(['x'], 'a.csv'))
}
const abrir = (ruta: string) => renderApp(<Routes><Route path="/i" element={<ImportarMovimientos />} /></Routes>, ruta)
const elegirCuenta = async (archivo: string, cuenta: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Cuenta de ${archivo}` }))
  await userEvent.click(await screen.findByRole('option', { name: cuenta }))
}
/** Un archivo por cuenta: a.csv en Revolut y b.csv en BBVA. */
async function leerDos(a: ReturnType<typeof m>[], b: ReturnType<typeof m>[]) {
  csv.leer.mockImplementation(async (_, f) => ({ movimientos: f.name === 'a.csv' ? a : b, avisos: [] }))
  abrir('/i')
  await userEvent.upload(await screen.findByLabelText('Archivos CSV'), [new File(['x'], 'a.csv'), new File(['x'], 'b.csv')])
  expect(csv.leer).not.toHaveBeenCalled()
  await elegirCuenta('a.csv', 'Revolut')
  await elegirCuenta('b.csv', 'BBVA')
}
const pulsar = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const fila = (t: string) => screen.findByText(t).then((e) => e.closest('tr')!)
const texto = (e: HTMLElement) => (e.textContent ?? '').replace(/\u00a0/g, ' ')

describe('ImportarMovimientos', () => {
  it('la línea de la hucha viene en positivo y entra en ella sin tocar el saldo', async () => {
    await leer(m(1, JAPON, 20), m(2, 'Transfer to BBVA', -100), m(3, 'Pan', -2))
    const f = await fila(JAPON)
    expect(texto(f)).toContain('Hucha reconocida')
    expect(texto(f)).toContain('+20,00 €')
    expect(texto(await fila('Transfer to BBVA'))).toContain('Cuenta reconocida')
    expect(texto(await fila('Pan'))).toContain('Sin categoría')
    await userEvent.click(screen.getByRole('button', { name: 'Importar 2' }))
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(csv.importar.mock.calls[0][0][0].movimientos).toEqual([
      { fecha: '2026-12-01', importe: -20, descripcion: JAPON, huchaId: 10 },
      { fecha: '2026-12-01', importe: -100, descripcion: 'Transfer to BBVA', otraCuentaId: 2 },
    ])
  })

  it('la hucha que falta se crea al importar, no antes, y sigue al archivo si cambia de cuenta', async () => {
    huchas.resumen.mockResolvedValue(resumen())
    await leer(m(1, JAPON, 20))
    expect(texto(await fila(JAPON))).toContain('No existe la hucha Japón (Viajes)')
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeDisabled()
    await pulsar('Crearla al importar')
    fireEvent.change(screen.getByLabelText('Lo que ya tenía Japón (Viajes)'), { target: { value: '300' } })
    await pulsar('Guardar')
    expect(texto(await fila(JAPON))).toContain('Se creará la hucha Japón (Viajes)')
    expect(csv.importar).not.toHaveBeenCalled()
    await elegirCuenta('a.csv', 'BBVA')
    await screen.findByText('Al importar se creará en BBVA:')
    await pulsar('Importar 1')
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(csv.importar.mock.calls[0][0]).toEqual([{
      cuentaId: 2,
      huchasNuevas: [{ nombre: 'Japón (Viajes)', guardado: 300 }],
      movimientos: [{ fecha: '2026-12-01', importe: -20, descripcion: JAPON, huchaNueva: 'Japón (Viajes)' }],
    }])
  })

  it('una hucha prevista que no se usa no se crea', async () => {
    huchas.resumen.mockResolvedValue(resumen())
    await leer(m(1, JAPON, 20), m(2, 'Transfer to BBVA', -5))
    await pulsar('Crearla al importar')
    await pulsar('Guardar')
    await userEvent.click(within(await fila(JAPON)).getByRole('button', { name: /^Categoría/ }))
    await userEvent.click(await screen.findByRole('option', { name: '—' }))
    await pulsar('Importar 1')
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(csv.importar.mock.calls[0][0][0].huchasNuevas).toEqual([])
  })

  describe('con los archivos de dos cuentas', () => {
    it('la transferencia sale una vez, se confirma y se envía una vez', async () => {
      await leerDos([m(1, 'To Ana', -100), m(2, 'Pan', -2)], [m(1, 'De Ana', 100, { fecha: '2026-12-02' }), m(2, 'Luz', -9)])
      const f = (await screen.findByText('Revolut → BBVA')).closest('tr')!
      expect(texto(f)).toContain('De Ana · 2026-12-02')
      expect(screen.getAllByText('To Ana')).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Importar 0' })).toBeDisabled()
      await pulsar('Confirmar')
      const saldo = (a: string) => texto(screen.getByText(a).closest('tr')!)
      expect(saldo('a.csv')).toContain('900,00 €antes, 1000,00 €')
      expect(saldo('b.csv')).toContain('600,00 €antes, 500,00 €')
      await pulsar('Importar 1')
      await waitFor(() => expect(csv.importar).toHaveBeenCalled())
      expect(csv.importar.mock.calls[0][0]).toEqual([{
        cuentaId: 1, huchasNuevas: [], movimientos: [{ fecha: '2026-12-01', importe: -100, descripcion: 'To Ana', otraCuentaId: 2 }],
      }])
      await waitFor(() => expect(screen.queryByText('To Ana')).not.toBeInTheDocument())
    })

    it('si no lo es, cada línea vuelve a su cuenta', async () => {
      await leerDos([m(1, 'To Ana', -100)], [m(1, 'De Ana', 100)])
      await screen.findByText('Revolut → BBVA')
      await pulsar('No lo es')
      expect(screen.queryByText('Revolut → BBVA')).not.toBeInTheDocument()
      expect(texto(await fila('To Ana'))).toContain('Sin categoría')
      await userEvent.click(screen.getByRole('button', { name: 'Cuenta que se ve' }))
      await userEvent.click(await screen.findByRole('option', { name: 'BBVA · 1 sin categoría' }))
      expect(texto(await fila('De Ana'))).toContain('Sin categoría')
    })

    it('si el texto nombra la cuenta, viene confirmada; al cambiar un archivo de cuenta, se deshace', async () => {
      await leerDos([m(1, 'Transfer to BBVA', -100)], [m(1, 'De Ana', 100)])
      expect(await screen.findByText('✓ Confirmada')).toBeInTheDocument()
      await elegirCuenta('b.csv', 'Caixa')
      await waitFor(() => expect(screen.queryByText('✓ Confirmada')).not.toBeInTheDocument())
    })
  })

  it('pone una categoría a varias; las de huchas y las ya puestas quedan fuera', async () => {
    await leer(m(1, JAPON, 20), m(2, 'Pan', -2), m(3, 'Leche', -1), m(4, 'Sueldo', 900), m(5, 'Transfer to BBVA', -100))
    expect(within(await fila(JAPON)).queryByRole('checkbox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar las que no tienen categoría' }))
    const varias = screen.getByRole('group', { name: 'Categoría para las marcadas' })
    expect(texto(varias)).toContain('3 seleccionadas')
    await userEvent.click(within(varias).getByRole('button', { name: 'Categoría de los gastos marcados' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Comida' }))
    await userEvent.click(within(varias).getByRole('button', { name: 'Aplicar' }))
    expect(texto(await fila('Pan'))).toContain('Comida')
    expect(texto(await fila('Leche'))).toContain('Comida')
    expect(texto(await fila('Sueldo'))).toContain('Sin categoría')
    expect(texto(await fila('Transfer to BBVA'))).toContain('Transferencia a BBVA')
    expect(screen.getByRole('button', { name: 'Importar 4' })).toBeInTheDocument()
  })

  it('una retirada sin nombre no puede ser un gasto: se elige la hucha y no cambia el saldo', async () => {
    huchas.resumen.mockResolvedValue(resumen('Casa', 'Coche'))
    await leer(m(1, 'Retirada del Pocket', -8, { deHucha: true }))
    const f = await fila('Retirada del Pocket')
    expect(texto(f)).toContain('Retirada de una hucha: elige cuál')
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeDisabled()
    await userEvent.click(within(f).getByRole('button', { name: 'Categoría de Retirada del Pocket' }))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['—', 'De la hucha Casa', 'De la hucha Coche'])
    await userEvent.click(screen.getByRole('option', { name: 'De la hucha Coche' }))
    await userEvent.click(screen.getByRole('button', { name: 'Importar 1' }))
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(csv.importar.mock.calls[0][0][0].movimientos).toEqual([{ fecha: '2026-12-01', importe: 8, descripcion: 'Retirada del Pocket', huchaId: 11 }])
  })

  const pareja = (mas = {}): Pareja => ({ cuentaId: 2, movimientoId: 70, fecha: '2026-12-02', descripcion: 'De mí', categoria: null, ...mas })
  const enviadas = () => csv.importar.mock.calls[0][0][0].movimientos

  it('si allí ya es un ingreso, avisa y no la pone sola aunque el texto nombre la cuenta', async () => {
    await leer(m(1, 'Transfer to BBVA', -100, { parejas: [pareja({ movimientoId: 77, categoria: 'Nómina' })] }))
    const f = await fila('Transfer to BBVA')
    expect(texto(f)).toContain('Allí es un ingreso (Nómina): pasará a transferencia')
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeDisabled()
    await userEvent.click(within(f).getByRole('button', { name: /¿Es la transferencia/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Importar 1' }))
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(enviadas()).toMatchObject([{ otraCuentaId: 2, parejaId: 77 }])
  })

  it('recuerda la cuenta elegida a mano y la pone en las demás con ese texto', async () => {
    await leer(m(1, 'To Ana', -100), m(2, 'TO  ANA', -50), m(3, 'Pan', -2))
    await userEvent.click(within(await fila('To Ana')).getByRole('button', { name: 'Categoría de To Ana' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Transferencia a BBVA' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Recordar para este texto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Importar 2' }))
    await waitFor(() => expect(csv.importar).toHaveBeenCalled())
    expect(enviadas()).toMatchObject([{ otraCuentaId: 2, recordar: true }, { otraCuentaId: 2, recordar: true }])
  })

  it('lo recordado sale puesto y se puede olvidar; si la pareja es de otra cuenta, manda ella', async () => {
    const recordada = { id: 9, cuentaId: 2 }
    csv.olvidar.mockResolvedValue({} as never)
    await leer(m(1, 'To Ana', -100, { recordada }), m(2, 'TO ANA', -50, { recordada, parejas: [pareja({ cuentaId: 3 })] }))
    expect(texto(await fila('To Ana'))).toContain('Transferencia a BBVA')
    const otra = screen.getByText(/transferencia con Caixa/).closest('tr')!
    expect(texto(otra)).toContain('Sin categoría')
    await userEvent.click(screen.getByRole('button', { name: 'Olvidar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Importar 0' })).toBeInTheDocument())
    expect(csv.olvidar).toHaveBeenCalledWith(1, 9)
  })

  it('aparta la otra mitad y no elige las repetidas', async () => {
    await leer(m(1, JAPON, -5), m(2, JAPON, 5, { posibleRepetido: true }))
    expect(await screen.findByText(/1 línea se queda fuera/)).toBeInTheDocument()
    expect(screen.getByText('Posible repetido: ya hay uno igual')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeInTheDocument()
  })
})
