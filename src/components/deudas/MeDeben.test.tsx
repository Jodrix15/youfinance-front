import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import { enPrestamos } from '@/components/movimientos/comun'
import { gastoPorCategoria } from '@/lib/gastos'
import { financeApi, prestamosApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import type { Movimiento, PrestamoResponse } from '@/types/api'
import MeDeben from './MeDeben'
import { leerPersonas, prepararPrestamos } from './prestamos'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  huchasApi: { resumen: async () => ({ huchas: [], cuentas: [] }) },
  prestamosApi: { todos: vi.fn(), crear: vi.fn(), editar: vi.fn(), borrar: vi.fn(), cobrar: vi.fn(), soltarCobro: vi.fn(), perder: vi.fn(), repartir: vi.fn() },
  financeApi: { cuentas: vi.fn(), movimientos: vi.fn(), categorias: vi.fn(), recurrentes: async () => [], crearTransaccion: vi.fn() },
}))
const api = vi.mocked(prestamosApi)
const finanzas = vi.mocked(financeApi)

const prestamo = (id: number, quien: string, mas: Partial<PrestamoResponse> = {}): PrestamoResponse => ({
  id, quien, motivo: 'Cena', importe: 100, fecha: '2026-12-01', prevista: null, perdidoEl: null, devuelto: 0, pendiente: 100, perdido: 0, movimiento: null, cobros: [], ...mas,
})
const movimiento = (id: number, mas: Partial<Movimiento> = {}): Movimiento => ({
  id, cuentaId: 1, cuentaNombre: 'Banco', tipoMovimiento: 'INGRESO', categoriaId: 9, categoriaNombre: 'Otros', importe: 24, descripcion: 'Bizum',
  fechaTransaccion: '2026-12-20', transferenciaId: null, cuentaContrapartidaId: null, cuentaContrapartidaNombre: null, ...mas,
})
const texto = (e: HTMLElement) => (e.textContent ?? '').replace(/\u00a0/g, ' ')

beforeEach(() => {
  vi.clearAllMocks()
  api.todos.mockResolvedValue([
    prestamo(1, 'Laura', { importe: 24, pendiente: 24 }),
    prestamo(2, 'Álex', { importe: 300, devuelto: 100, pendiente: 200 }),
    prestamo(3, 'Nuria', { importe: 50, pendiente: 50, prevista: '2026-12-15', movimiento: { id: 7, descripcion: 'Concierto', fecha: '2026-12-01', importe: -120, cuentaNombre: 'Banco' } }),
    prestamo(4, 'Irene', { importe: 45, devuelto: 45, pendiente: 0 }),
  ])
  finanzas.cuentas.mockResolvedValue([{ id: 1, nombreCuenta: 'Banco', tipo: 'CORRIENTE', cerradaEl: null }] as never)
  finanzas.categorias.mockResolvedValue([{ id: 8, nombre: 'Restaurantes', tipo: 'GASTO' }] as never)
  finanzas.movimientos.mockResolvedValue([
    movimiento(20),
    movimiento(21, { descripcion: 'Bizum de LAURA', fechaTransaccion: '2026-12-10' }),
    movimiento(22, { importe: 1900, descripcion: 'Nómina' }),
    movimiento(23, { descripcion: 'Ya usado', devolucionDe: { prestamoId: 4, quien: 'Irene' } }),
  ])
  for (const f of [api.crear, api.editar, api.cobrar, api.perder]) f.mockResolvedValue(prestamo(1, 'Laura') as never)
})

describe('Me deben', () => {
  it('suma lo que falta, pone primero a quien va tarde y aparta los terminados', async () => {
    renderApp(<MeDeben />)
    const tabla = await screen.findByRole('region', { name: 'Me deben' })
    expect(within(tabla).getAllByRole('button', { name: /me ha pagado/ }).map((b) => b.getAttribute('aria-label')))
      .toEqual(['Nuria me ha pagado', 'Álex me ha pagado', 'Laura me ha pagado'])
    expect(texto(document.body)).toContain('274,00 €3 personas · no cuenta en tu patrimonio')
    expect(texto(document.body)).toContain('50,00 €1 préstamo')
    expect(within(tabla).queryByText('Irene')).toBeNull()
    await userEvent.click(within(tabla).getByRole('button', { name: /Terminados \(1\)/ }))
    expect(within(tabla).getByText('Irene')).toBeInTheDocument()
  })

  it('al cobrar propone el ingreso que nombra a la persona y solo los que caben en lo que debe', async () => {
    const user = userEvent.setup()
    renderApp(<MeDeben />)
    await user.click(await screen.findByRole('button', { name: 'Laura me ha pagado' }))
    const ventana = await screen.findByRole('dialog', { name: 'Laura me ha pagado' })
    expect(await within(ventana).findByRole('radio', { name: /Bizum de LAURA/ })).toBeChecked()
    expect(within(ventana).getAllByRole('radio')).toHaveLength(3)
    await user.click(within(ventana).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.cobrar).toHaveBeenCalledWith(1, { transaccionId: 21 }))
  })

  it('apuntar la devolución a mano no deja pasar de lo que debe', async () => {
    const user = userEvent.setup()
    renderApp(<MeDeben />)
    await user.click(await screen.findByRole('button', { name: 'Álex me ha pagado' }))
    const ventana = await screen.findByRole('dialog', { name: 'Álex me ha pagado' })
    expect(within(ventana).getByRole('radio', { name: /Apuntarlo ahora/ })).toBeChecked()
    const importe = within(ventana).getByLabelText('Importe')
    await user.clear(importe)
    await user.type(importe, '201')
    await user.click(within(ventana).getByRole('button', { name: 'Guardar' }))
    expect(texto(ventana)).toContain('Como máximo te debe 200,00 €')
    await user.clear(importe)
    await user.type(importe, '150')
    await user.click(within(ventana).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.cobrar).toHaveBeenCalledWith(2, expect.objectContaining({ cuentaId: 1, importe: 150 })))
  })

  it('dar por perdido avisa de que cuenta como gasto', async () => {
    const user = userEvent.setup()
    renderApp(<MeDeben />)
    await user.click(await screen.findByText('Nuria'))
    const panel = await screen.findByRole('dialog', { name: 'Nuria' })
    expect(within(panel).getByRole('link', { name: 'Concierto' })).toHaveAttribute('href', '/movimientos?desde=2026-12-01&hasta=2026-12-01&ver=7')
    await user.click(within(panel).getByRole('button', { name: 'Dar por perdido' }))
    const aviso = await screen.findByText(/pasarán a contar como gasto tuyo/)
    await user.click(within(aviso.closest('[role="dialog"],[role="alertdialog"]') as HTMLElement).getByRole('button', { name: 'Dar por perdido' }))
    await waitFor(() => expect(api.perder).toHaveBeenCalledWith(3, true))
  })

  it('sin cuenta no crea ningún movimiento', async () => {
    const user = userEvent.setup()
    renderApp(<MeDeben />)
    await user.click(await screen.findByRole('button', { name: '+ Me deben dinero' }))
    const ventana = await screen.findByRole('dialog', { name: 'Me deben dinero' })
    await user.type(within(ventana).getByLabelText('Quién te debe'), 'Pau')
    await user.type(within(ventana).getByLabelText('Importe'), '30')
    await user.click(within(ventana).getByLabelText('El dinero salió de'))
    fireEvent.mouseDown(await screen.findByRole('option', { name: /Ya está apuntado/ }))
    await user.click(within(ventana).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.crear.mock.calls[0]?.[0]).toMatchObject({ quien: 'Pau', importe: 30, cuentaId: null }))
  })
})

describe('en un movimiento', () => {
  it('reparte un gasto a partes iguales', async () => {
    const user = userEvent.setup()
    renderApp(<MovimientoModal enPanel movimiento={movimiento(30, { tipoMovimiento: 'GASTO', importe: -100, descripcion: 'Cena', categoriaId: 8, categoriaNombre: 'Restaurantes' })} onClose={() => {}} />)
    await user.click(await screen.findByRole('button', { name: 'Apuntar quién me debe' }))
    const ventana = await screen.findByRole('dialog', { name: /Te deben una parte/ })
    await user.type(within(ventana).getByLabelText('Persona 1'), 'Laura')
    await user.click(within(ventana).getByRole('button', { name: '+ Otra persona' }))
    await user.type(within(ventana).getByLabelText('Persona 2'), 'Pau')
    await user.click(within(ventana).getByRole('button', { name: 'A partes iguales contigo' }))
    expect(texto(ventana)).toContain('Cuenta como gasto tuyo33,34 €')
    await user.click(within(ventana).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.repartir).toHaveBeenCalledWith(30, [{ quien: 'Laura', importe: 33.33 }, { quien: 'Pau', importe: 33.33 }]))
  })

  it('un ingreso se enlaza con quien nombra', async () => {
    const user = userEvent.setup()
    renderApp(<MovimientoModal enPanel movimiento={movimiento(21, { descripcion: 'Bizum de laura' })} onClose={() => {}} />)
    const caja = await screen.findByRole('region', { name: '¿Es una devolución?' })
    const primero = within(caja).getAllByRole('button')[0]
    expect(primero).toHaveTextContent('Laura')
    await user.click(primero)
    await waitFor(() => expect(api.cobrar).toHaveBeenCalledWith(1, { transaccionId: 21 }))
  })

  it('al añadir un gasto se dice quién debe una parte', async () => {
    const user = userEvent.setup()
    finanzas.crearTransaccion.mockResolvedValue({} as never)
    renderApp(<MovimientoModal onClose={() => {}} />)
    const ventana = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
    await user.type(within(ventana).getByLabelText('Importe'), '60')
    await user.click(within(ventana).getByRole('checkbox', { name: /Me deben una parte/ }))
    await user.type(within(ventana).getByLabelText('Persona 1'), 'Marc')
    await user.type(within(ventana).getByLabelText('Importe de la persona 1'), '61')
    await user.click(within(ventana).getByRole('button', { name: 'Categoría' }))
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Restaurantes' }))
    await user.click(within(ventana).getByRole('button', { name: 'Añadir movimiento' }))
    expect(texto(ventana)).toContain('no puede pasar de 60,00 €')
    await user.click(within(ventana).getByRole('button', { name: 'Todo' }))
    await user.click(within(ventana).getByRole('button', { name: 'Añadir movimiento' }))
    await waitFor(() => expect(finanzas.crearTransaccion).toHaveBeenCalledWith(1, expect.objectContaining({ importe: 60, deben: [{ quien: 'Marc', importe: 60 }] })))
  })
})

describe('cálculos', () => {
  const gasto = (deben: Movimiento['deben'], propio: number) =>
    movimiento(1, { tipoMovimiento: 'GASTO', importe: -96, propio, deben, categoriaNombre: 'Restaurantes' })
  const debe = (importe: number, pendiente: number, perdido = 0) => ({ prestamoId: 1, quien: 'X', importe, pendiente, perdido })

  it('dice en la lista qué parte es de otros', () => {
    const t = (m: Movimiento) => JSON.parse(JSON.stringify(enPrestamos(m)).replace(/\u00a0/g, ' ')) as unknown
    expect(enPrestamos(gasto([], -96))).toBeNull()
    expect(t(gasto([debe(24, 24), debe(24, 0)], -48))).toEqual({ etiqueta: 'Te deben 24,00 €', nota: 'gasto tuyo: 48,00 €' })
    expect(t(gasto([debe(96, 0)], 0))).toEqual({ etiqueta: 'Devuelto', nota: 'no es gasto', categoria: 'Préstamo' })
    // Perdido entero: es un gasto como otro cualquiera.
    expect(enPrestamos(gasto([debe(96, 0, 96)], -96))).toBeNull()
  })

  it('en los gastos solo suma la parte propia', () => {
    expect(gastoPorCategoria([gasto([debe(48, 48)], -48)], { anio: 2026, mes: 12 }, null).get('Restaurantes')).toBe(48)
  })

  it('la misma persona lleva el mismo color y una fecha de hoy aún no es tarde', () => {
    const [a, b, c] = prepararPrestamos([prestamo(1, 'A'), prestamo(2, 'B', { prevista: '2027-01-01' }), prestamo(3, 'A', { prevista: '2026-12-31' })], '2027-01-01')
    expect(a.color).toBe(c.color)
    expect(a.color).not.toBe(b.color)
    expect([a.tarde, b.tarde, c.tarde]).toEqual([false, false, true])
  })

  it('no deja filas a medias', () => {
    expect(leerPersonas([{ clave: 1, quien: 'A', importe: '' }], 10)).toHaveProperty('error')
    expect(leerPersonas([{ clave: 1, quien: 'A', importe: '10' }, { clave: 2, quien: '', importe: '' }], 10)).toEqual({ deben: [{ quien: 'A', importe: 10 }] })
  })
})
