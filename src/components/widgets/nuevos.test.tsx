import { beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { hoyISO } from '@/lib/fecha'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import PresupuestoWidget from './PresupuestoWidget'
import UltimosMovimientosWidget from './UltimosMovimientosWidget'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  huchasApi: { resumen: async () => ({ huchas: [], cuentas: [] }), deCuenta: async () => [] },
  financeApi: {
    presupuestos: vi.fn(), movimientos: vi.fn(), categorias: vi.fn(), cuentas: vi.fn(), inversiones: vi.fn(), recurrentes: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const hoy = new Date()
const [anio, mes] = [hoy.getFullYear(), hoy.getMonth() + 1]
const dia1 = `${hoyISO().slice(0, 7)}-01`
const gasto = (id: number, categoriaId: number, importe: number, resto = {}) => ({
  id, categoriaId, categoriaNombre: 'Comida', importe, tipoMovimiento: 'GASTO', fechaTransaccion: dia1,
  cuentaId: 1, cuentaNombre: 'Diario', descripcion: `Compra ${id}`, transferenciaId: null, ...resto,
})
const presupuesto = (resto = {}) => ({
  id: 1, nombre: 'El mío', periodo: 'MENSUAL', anio, mes, semana: null, cantidadBase: 2000, descontarGastosFijos: true,
  totalPresupuestado: 300, fechaCreacion: dia1,
  partidas: [
    { id: 1, categoriaId: 3, categoriaNombre: 'Comida', nombre: null, importe: 200 },
    { id: 2, categoriaId: 4, categoriaNombre: 'Ocio', nombre: null, importe: 50 },
    { id: 3, categoriaId: null, categoriaNombre: null, nombre: 'Regalos', importe: 50 },
  ],
  ...resto,
})
const texto = () => (document.body.textContent ?? '').replace(/\s/g, ' ')

beforeEach(() => {
  api.presupuestos.mockResolvedValue([presupuesto()] as never)
  api.categorias.mockResolvedValue([])
  api.cuentas.mockResolvedValue([{ id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE', saldo: 100 }] as never)
  api.inversiones.mockResolvedValue([])
  api.recurrentes.mockResolvedValue([])
  api.movimientos.mockResolvedValue([
    gasto(1, 3, -80), gasto(2, 4, -60),
    // Ya descontado como gasto fijo: no se cuenta otra vez.
    gasto(3, 3, -700, { pagoDe: { recurrenteId: 5, nombre: 'Alquiler', mes: dia1.slice(0, 7) } }),
  ] as never)
})

it('el presupuesto dice lo que queda, lo que se pasa y no inventa lo que no se puede seguir', async () => {
  renderApp(<PresupuestoWidget />)
  await screen.findByText('Comida')
  expect(texto()).toContain('110,00 €por gastar de 250 €')
  expect(texto()).toContain('quedan 120,00 €')
  expect(texto()).toContain('10,00 € de más')
  expect(screen.getByText('Regalos').parentElement).toHaveTextContent(/^Regalos50,00\s€$/)
})

it('sin presupuesto de este mes ofrece crearlo', async () => {
  api.presupuestos.mockResolvedValue([presupuesto({ anio: anio - 1 })] as never)
  renderApp(<PresupuestoWidget />)
  expect(await screen.findByRole('link', { name: 'Crear uno' })).toHaveAttribute('href', '/presupuestos')
})

it('los últimos movimientos salen una vez y abren su detalle', async () => {
  const traspaso = { tipoMovimiento: 'TRANSFERENCIA', descripcion: 'A la hucha', transferenciaId: 'x', categoriaId: null, categoriaNombre: null }
  api.movimientos.mockResolvedValue([
    gasto(1, 3, -80), gasto(4, 0, -50, traspaso), gasto(5, 0, 50, { ...traspaso, cuentaId: 2, cuentaNombre: 'Ahorro' }),
  ] as never)
  renderApp(<UltimosMovimientosWidget />)
  expect(await screen.findAllByText('A la hucha')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: /Compra 1/ }))
  expect(within(await screen.findByRole('dialog')).getByDisplayValue('Compra 1')).toBeInTheDocument()
})
