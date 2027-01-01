import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Presupuestos from '@/pages/Presupuestos'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    presupuestos: vi.fn(),
    categorias: vi.fn(),
    movimientos: vi.fn(),
    gastosFijosMes: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const presupuesto = (id: number, nombre: string, mes: number, descontarGastosFijos = true) => ({
  id, nombre, periodo: 'MENSUAL', anio: 2026, mes, semana: null, cantidadBase: 2000,
  descontarGastosFijos, totalPresupuestado: 0, partidas: [],
})
const texto = (el: HTMLElement) => (el.textContent ?? '').replace(/\s/g, ' ')
const tarjeta = async (nombre: string) =>
  (await screen.findByText(nombre)).parentElement!.parentElement!.parentElement!

beforeEach(() => {
  api.presupuestos.mockReset().mockResolvedValue([
    // El nombre no puede ser el de un mes: la página ya escribe el de ahora.
    presupuesto(1, 'Casa enero', 1),
    presupuesto(2, 'Casa marzo', 3),
    presupuesto(3, 'Sin fijos', 3, false),
  ] as never)
  api.categorias.mockReset().mockResolvedValue([])
  api.movimientos.mockReset().mockResolvedValue([])
  // En marzo se cobra además el seguro anual.
  api.gastosFijosMes.mockReset().mockImplementation(async (_anio, mes) =>
    ({ suscripciones: 0, recurrentes: 0, cuotasDeuda: 0, total: mes === 3 ? 900 : 600 }))
})

it('cada presupuesto resta los gastos fijos de su mes, los mismos del dashboard', async () => {
  renderApp(<Presupuestos />)
  const enero = await tarjeta('Casa enero')
  const marzo = await tarjeta('Casa marzo')
  await waitFor(() => expect(texto(enero)).toContain('Disponible1400,00 €'))
  await waitFor(() => expect(texto(marzo)).toContain('Disponible1100,00 €'))
  expect(texto(await tarjeta('Sin fijos'))).toContain('Disponible2000,00 €')
  expect(api.gastosFijosMes).toHaveBeenCalledWith(2026, 1)
  expect(api.gastosFijosMes).toHaveBeenCalledWith(2026, 3)
})

it('si no se conocen los gastos fijos no inventa el disponible', async () => {
  api.gastosFijosMes.mockRejectedValue(new Error('sin red'))
  renderApp(<Presupuestos />)
  const enero = await tarjeta('Casa enero')
  expect(within(enero).getAllByText('—')).toHaveLength(2)
  await userEvent.click(screen.getByRole('button', { name: '+ Nuevo presupuesto' }))
  const formulario = within(await screen.findByRole('dialog'))
  expect(texto(formulario.getByText(/Disponible:/))).toBe('Disponible: —')
})

it('un gasto fijo ya descontado no se vuelve a sumar con su movimiento', async () => {
  const conPartida = (descontar: boolean) => ({
    ...presupuesto(4, 'Casa', 3, descontar),
    totalPresupuestado: 100,
    partidas: [{ id: 1, categoriaId: 1, categoriaNombre: 'Vivienda', nombre: null, importe: 100 }],
  })
  const gasto = (id: number, importe: number, pagoDe: unknown = null) => ({
    id, importe, pagoDe, tipoMovimiento: 'GASTO', categoriaId: 1, categoriaNombre: 'Vivienda', fechaTransaccion: '2026-03-04',
  })
  api.movimientos.mockResolvedValue([gasto(1, -40), gasto(2, -600, { recurrenteId: 5, nombre: 'Alquiler', mes: '2026-03' })] as never)

  api.presupuestos.mockResolvedValue([conPartida(true)] as never)
  const { unmount } = renderApp(<Presupuestos />)
  await waitFor(async () => expect(texto(await tarjeta('Casa'))).toContain('40,00 €'))
  expect(texto(await tarjeta('Casa'))).not.toContain('640,00 €')
  expect(screen.getByText(/ya se han restado del disponible/)).toBeInTheDocument()
  unmount()

  // Si no se descuentan los fijos, su movimiento cuenta como cualquier gasto.
  api.presupuestos.mockResolvedValue([conPartida(false)] as never)
  renderApp(<Presupuestos />)
  await waitFor(async () => expect(texto(await tarjeta('Casa'))).toContain('640,00 €'))
  expect(screen.queryByText(/ya se han restado/)).toBeNull()
})
