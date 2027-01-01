import { beforeEach, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { renderApp } from '@/test/render'
import FlujoCajaWidget from './FlujoCajaWidget'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { flujoCaja: vi.fn(), movimientos: vi.fn(), gastosCategoria: vi.fn(), ingresosPorCategoria: vi.fn() },
}))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
type Grafico = {
  data: { datasets: { label: string; data: (number | null)[] }[] }
  options: { onClick: (e: unknown, puntos: { index: number }[]) => void }
}
const grafico = vi.hoisted(() => ({ props: null as unknown }))
vi.mock('react-chartjs-2', () => ({
  Chart: (props: unknown) => {
    grafico.props = props
    return null
  },
}))
const api = vi.mocked(financeApi)
const anio = new Date().getFullYear()
const mesHoy = new Date().getMonth() + 1
// Un mes en negativo que no sea el de ahora, que es en el que se abre.
const malo = mesHoy === 1 ? 2 : 1

beforeEach(() => {
  api.flujoCaja.mockResolvedValue(
    MESES_LARGOS.map((_, i) => ({ mes: i + 1, ingresos: 1000, gastos: i === malo - 1 ? 1200 : 600 })) as never,
  )
  api.gastosCategoria.mockResolvedValue([
    { categoria: 'Casa', color: null, total: 900 },
    { categoria: 'Comida', color: null, total: 300 },
  ])
  const dia = (d: string) => `${anio}-${String(malo).padStart(2, '0')}-${d}`
  api.movimientos.mockResolvedValue([
    { tipoMovimiento: 'INGRESO', importe: 1000, fechaTransaccion: dia('01') },
    { tipoMovimiento: 'GASTO', importe: -1200, fechaTransaccion: dia('03') },
    { tipoMovimiento: 'TRANSFERENCIA', importe: -50, fechaTransaccion: dia('03') },
  ] as never)
  api.ingresosPorCategoria.mockResolvedValue([{ categoria: 'Nómina', familia: 'ACTIVO', color: null, total: 1000 }])
})

/** Las cifras de abajo. */
const cifras = () => [...document.querySelectorAll('[aria-live]')].at(-1)!.textContent!.replace(/\s/g, ' ')
const serie = (nombre: string) => (grafico.props as Grafico).data.datasets.find((d) => d.label === nombre)!.data
const cargado = () => screen.findByText(/^-?[\d.]+,00\s€$/, { selector: '[aria-live] span:first-child b' })

it('empieza en todo el año, mes a mes, con los gastos hacia abajo', async () => {
  renderApp(<FlujoCajaWidget />)
  await cargado()
  expect(screen.getByRole('button', { name: /^Periodo/ })).toHaveTextContent('Todo el año')
  expect(cifras()).toContain('Gastos 7800,00 €')
  expect(serie('Gastos')).toHaveLength(12)
  expect(serie('Gastos')[malo - 1]).toBe(-1200)
  expect(serie('Ahorro')[malo - 1]).toBe(-200)
})

it('al elegir un mes, el gráfico, las cifras y el desglose son de ese mes', async () => {
  const user = userEvent.setup()
  renderApp(<FlujoCajaWidget />)
  await cargado()
  act(() => (grafico.props as Grafico).options.onClick({}, [{ index: malo - 1 }]))
  await waitFor(() => expect(cifras()).toContain('Ahorro -200,00 €'))
  // Un valor por día, y el ahorro se va sumando. Las transferencias no cuentan.
  expect(serie('Ingresos')).toHaveLength(new Date(anio, malo, 0).getDate())
  expect(serie('Gastos').slice(0, 4)).toEqual([-0, -0, -1200, -0])
  if (malo < mesHoy) expect(serie('Ahorro acumulado').slice(0, 4)).toEqual([1000, 1000, -200, -200])
  await user.click(screen.getByRole('button', { name: 'Ver en qué' }))
  const v = screen.getByRole('dialog', { name: `${mayuscula(MESES_LARGOS[malo - 1])} ${anio}` })
  expect(await within(v).findByText('Casa')).toBeInTheDocument()
  expect(api.gastosCategoria).toHaveBeenCalledWith({ anio, mes: malo })
  expect(api.ingresosPorCategoria).toHaveBeenCalledWith({ anio, mes: malo })
  // Se gastó más de lo que entró: el reparto lo dice.
  await user.click(within(v).getByRole('button', { name: 'Reparto' }))
  expect(v).toHaveTextContent('Sale de tus ahor')
})

it('otro año se abre entero', async () => {
  const user = userEvent.setup()
  renderApp(<FlujoCajaWidget />)
  await cargado()
  await user.click(screen.getByRole('button', { name: 'Año anterior' }))
  expect(api.flujoCaja).toHaveBeenLastCalledWith(anio - 1)
  expect(await screen.findByText('Todo el año')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Ver en qué' }))
  expect(screen.getByRole('dialog', { name: `Flujo de caja de ${anio - 1}` })).toBeInTheDocument()
})
