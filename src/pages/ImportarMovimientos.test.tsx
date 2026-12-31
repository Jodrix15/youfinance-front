import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { huchasApi } from '@/lib/finance'
import { importacionApi } from '@/lib/importarCsv'
import { renderApp } from '@/test/render'
import ImportarMovimientos from './ImportarMovimientos'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: {
    cuentas: async () => [
      { id: 1, nombreCuenta: 'Revolut', saldo: 1000, tipo: 'CORRIENTE', cerradaEl: null },
      { id: 2, nombreCuenta: 'BBVA', saldo: 500, tipo: 'CORRIENTE', cerradaEl: null },
    ],
    categorias: async () => [
      { id: 5, nombre: 'Comida', tipo: 'GASTO', color: null },
      { id: 6, nombre: 'Nómina', tipo: 'INGRESO', color: null },
    ],
  },
  huchasApi: { resumen: vi.fn(), crear: vi.fn() },
}))
vi.mock('@/lib/importarCsv', () => ({ importacionApi: { leer: vi.fn(), importar: vi.fn() } }))
const csv = vi.mocked(importacionApi)
const huchas = vi.mocked(huchasApi)

const resumen = (...nombres: string[]) => ({
  huchas: nombres.map((nombre, i) => ({ id: i + 10, cuentaId: 1, cuentaNombre: 'Revolut', nombre, archivadaEl: null, todaLaCuenta: false })),
  cuentas: [{ id: 1, nombre: 'Revolut', saldo: 1000, enHuchas: 0, libre: 1000, paraHuchas: true }],
}) as unknown as Awaited<ReturnType<typeof huchasApi.resumen>>
const m = (linea: number, descripcion: string, importe: number, mas = {}) => ({ linea, fecha: '2026-12-01', descripcion, importe, posibleRepetido: false, ...mas })
const JAPON = 'Al Pocket EUR Japón (Viajes) desde EUR'

beforeEach(() => {
  vi.clearAllMocks()
  huchas.resumen.mockResolvedValue(resumen('Japón (Viajes)'))
  csv.importar.mockResolvedValue({ importados: 1 })
})
async function leer(...movimientos: ReturnType<typeof m>[]) {
  csv.leer.mockResolvedValue({ movimientos, avisos: [] })
  renderApp(<Routes><Route path="/i/:id" element={<ImportarMovimientos />} /></Routes>, '/i/1')
  await userEvent.upload(await screen.findByLabelText('Archivo CSV'), new File(['x'], 'a.csv'))
}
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
    expect(csv.importar.mock.calls[0][1]).toEqual([
      { fecha: '2026-12-01', importe: -20, descripcion: JAPON, huchaId: 10 },
      { fecha: '2026-12-01', importe: -100, descripcion: 'Transfer to BBVA', otraCuentaId: 2 },
    ])
  })

  it('avisa de la hucha que falta, la crea y entonces la elige', async () => {
    huchas.resumen.mockResolvedValue(resumen())
    huchas.crear.mockImplementation(async () => {
      const r = resumen('Japón (Viajes)')
      huchas.resumen.mockResolvedValue(r)
      return r
    })
    await leer(m(1, JAPON, 20))
    expect(texto(await fila(JAPON))).toContain('No existe la hucha Japón (Viajes)')
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Crearla' }))
    fireEvent.change(screen.getByLabelText('Lo que ya tenía Japón (Viajes)'), { target: { value: '300' } })
    await userEvent.click(screen.getByRole('button', { name: 'Crear 1' }))
    await waitFor(async () => expect(texto(await fila(JAPON))).toContain('Hucha reconocida'))
    expect(huchas.crear.mock.calls[0][0]).toMatchObject([{ cuentaId: 1, nombre: 'Japón (Viajes)', guardado: 300, faltaEnElSaldo: false }])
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

  it('aparta la otra mitad y no elige las repetidas', async () => {
    await leer(m(1, JAPON, -5), m(2, JAPON, 5, { posibleRepetido: true }))
    expect(await screen.findByText(/1 línea se queda fuera/)).toBeInTheDocument()
    expect(screen.getByText('Posible repetido: ya hay uno igual')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Importar 0' })).toBeInTheDocument()
  })
})
