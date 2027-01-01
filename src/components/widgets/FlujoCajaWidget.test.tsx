import { beforeEach, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { renderApp } from '@/test/render'
import FlujoCajaWidget from './FlujoCajaWidget'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { flujoCaja: vi.fn(), gastosCategoria: vi.fn(), ingresosPorCategoria: vi.fn() },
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
  api.ingresosPorCategoria.mockResolvedValue([{ categoria: 'Nómina', familia: 'ACTIVO', color: null, total: 1000 }])
})

it('empieza en el mes actual y pinta los gastos hacia abajo', async () => {
  renderApp(<FlujoCajaWidget />)
  expect(await screen.findByText(/40,0/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Periodo/ })).toHaveTextContent(mayuscula(MESES_LARGOS[mesHoy - 1]))
  const { datasets } = (grafico.props as Grafico).data
  expect(datasets.find((d) => d.label === 'Gastos')!.data[malo - 1]).toBe(-1200)
  expect(datasets.find((d) => d.label === 'Ahorro')!.data[malo - 1]).toBe(-200)
})

it('al pulsar un mes, las cifras y el desglose son de ese mes', async () => {
  const user = userEvent.setup()
  renderApp(<FlujoCajaWidget />)
  await screen.findByText(/40,0/)
  act(() => (grafico.props as Grafico).options.onClick({}, [{ index: malo - 1 }]))
  expect(screen.getByText(/-200,00/)).toBeInTheDocument()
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
  await screen.findByText(/40,0/)
  await user.click(screen.getByRole('button', { name: 'Año anterior' }))
  expect(api.flujoCaja).toHaveBeenLastCalledWith(anio - 1)
  expect(await screen.findByText('Todo el año')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Ver en qué' }))
  expect(screen.getByRole('dialog', { name: `Flujo de caja de ${anio - 1}` })).toBeInTheDocument()
})
