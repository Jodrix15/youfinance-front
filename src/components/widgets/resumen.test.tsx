import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import GastosFijosWidget from './GastosFijosWidget'
import MetricsWidget from './MetricsWidget'
import s from './Widgets.module.css'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: { dashboardResumen: vi.fn(), patrimonioEvolucion: vi.fn(), gastosFijosMes: vi.fn(), recurrentes: vi.fn() },
}))
const api = vi.mocked(financeApi)

beforeEach(() => {
  api.patrimonioEvolucion.mockResolvedValue({ fechas: [] } as never)
  api.recurrentes.mockResolvedValue([])
  api.gastosFijosMes.mockResolvedValue({ suscripciones: 10, recurrentes: 30, cuotasDeuda: 0, total: 40 })
})
const resumen = (patrimonioNeto: number, capitalDeuda: number) =>
  api.dashboardResumen.mockResolvedValue({ patrimonioNeto, capitalCuentas: 50, capitalInversion: 0, capitalDeuda, gastoFijoProximoMes: 40 } as never)
const colorDe = async (nombre: RegExp) => (await screen.findByText(nombre)).nextElementSibling!.className

it('el resumen: verde en positivo, rojo en negativo, las deudas en rojo y la previsión en amarillo', async () => {
  resumen(-20, 70)
  renderApp(<MetricsWidget />)
  expect(await colorDe(/Patrimonio neto/)).toBe(s.baja)
  expect(await colorDe(/Cuentas y ahorros/)).toBe(s.sube)
  expect(await colorDe(/Inversiones/)).toBe('')
  expect(await colorDe(/Deuda total/)).toBe(s.baja)
  expect(await colorDe(/Gasto fijo de/)).toBe(s.prevision)
})

it('sin deudas, la cifra va sin color', async () => {
  resumen(20, 0)
  renderApp(<MetricsWidget />)
  expect(await colorDe(/Patrimonio neto/)).toBe(s.sube)
  expect(await colorDe(/Deuda total/)).toBe('')
})

it('los gastos fijos dicen a cuántos meses está el que se ve', async () => {
  const user = userEvent.setup()
  renderApp(<GastosFijosWidget />)
  expect(await screen.findByText('mes actual')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Mes anterior' }))
  expect(await screen.findByText('hace 1 mes')).toBeInTheDocument()
  for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
  expect(await screen.findByText('en 2 meses')).toBeInTheDocument()
})
