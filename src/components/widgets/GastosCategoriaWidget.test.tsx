import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { claveMes, mesDe, sumarMeses } from '@/lib/gastos'
import { renderApp } from '@/test/render'
import GastosCategoriaWidget from './GastosCategoriaWidget'
import RitmoGastoWidget from './RitmoGastoWidget'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { gastosCategoria: vi.fn(), movimientos: vi.fn() },
}))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
vi.mock('@/components/ui/DonutChart', () => ({ DonutChart: () => null }))
const grafico = vi.hoisted(() => ({ datos: [] as (number | null)[][] }))
vi.mock('react-chartjs-2', () => ({
  Line: (p: { data: { datasets: { data: (number | null)[] }[] } }) => {
    grafico.datos = p.data.datasets.map((d) => d.data)
    return null
  },
}))
const api = vi.mocked(financeApi)

const este = claveMes(mesDe(new Date()))
const pasado = claveMes(sumarMeses(mesDe(new Date()), -1))
const gasto = (fecha: string, importe: number, categoriaNombre: string, categoriaId: number) => ({
  fechaTransaccion: fecha, importe, categoriaNombre, categoriaId, tipoMovimiento: 'GASTO',
})

beforeEach(() => {
  api.gastosCategoria.mockResolvedValue([
    { categoria: 'Comida', color: null, total: 120 },
    { categoria: 'Ocio', color: null, total: 30 },
  ])
  // Todo el día 1: así el resultado no depende del día en que se pase el test.
  api.movimientos.mockResolvedValue([
    gasto(`${este}-01`, -120, 'Comida', 3), gasto(`${este}-01`, -30, 'Ocio', 4),
    gasto(`${pasado}-01`, -70, 'Comida', 3), gasto(`${pasado}-01`, -45, 'Ocio', 4),
  ] as never)
})

it('enseña cuánto cambia cada categoría y el total, y enlaza a su página', async () => {
  renderApp(<GastosCategoriaWidget />)
  expect(await screen.findByText(/^\+50\s€$/)).toBeInTheDocument()
  expect(screen.getByText(/^−15\s€$/)).toBeInTheDocument()
  expect(screen.getByText(/^35,00\s€ más$/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Comida/ })).toHaveAttribute('href', '/categorias/3')
})

it('en un mes futuro no compara', async () => {
  const user = userEvent.setup()
  renderApp(<GastosCategoriaWidget />)
  await screen.findByText(/^\+50\s€$/)
  await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
  expect(screen.queryByText(/€ (más|menos)$/)).toBeNull()
})

it('el ritmo dice cuánto más se lleva y no dibuja los días que faltan', async () => {
  renderApp(<RitmoGastoWidget />)
  expect(await screen.findByText(/35,00\s€ más/)).toBeInTheDocument()
  const [actual, anterior] = grafico.datos
  expect(actual.filter((v) => v !== null)).toHaveLength(new Date().getDate())
  expect(anterior[0]).toBe(115)
})
