import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import GastosFijosWidget from './GastosFijosWidget'
import MetricsWidget from './MetricsWidget'
import RecurrentesWidget from './RecurrentesWidget'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: { dashboardResumen: vi.fn(), patrimonioEvolucion: vi.fn(), gastosFijosMes: vi.fn(), recurrentes: vi.fn(), categorias: vi.fn().mockResolvedValue([]) },
}))
const api = vi.mocked(financeApi)

beforeEach(() => {
  api.patrimonioEvolucion.mockResolvedValue({ fechas: [] } as never)
  api.recurrentes.mockResolvedValue([])
  api.gastosFijosMes.mockResolvedValue({ suscripciones: 10, recurrentes: 30, cuotasDeuda: 0, total: 40 })
})
const resumen = (patrimonioNeto: number, capitalDeuda: number) =>
  api.dashboardResumen.mockResolvedValue({ patrimonioNeto, capitalCuentas: 50, capitalInversion: 0, capitalDeuda, gastoFijoProximoMes: 40 } as never)
const colorDe = async (nombre: RegExp) => (await screen.findByText(nombre)).nextElementSibling!.getAttribute('style')

it('el resumen: verde en positivo, rojo en negativo, las deudas en rojo y la previsión en amarillo', async () => {
  resumen(-20, 70)
  renderApp(<MetricsWidget />)
  expect(await colorDe(/Patrimonio neto/)).toBe('color: var(--baja);')
  expect(await colorDe(/Cuentas y ahorros/)).toBe('color: var(--sube);')
  expect(await colorDe(/Inversiones/)).toBe(null)
  expect(await colorDe(/Deuda total/)).toBe('color: var(--baja);')
  expect(await colorDe(/Gasto fijo de/)).toBe('color: var(--prevision);')
})

it('sin deudas, la cifra va sin color', async () => {
  resumen(20, 0)
  renderApp(<MetricsWidget />)
  expect(await colorDe(/Patrimonio neto/)).toBe('color: var(--sube);')
  expect(await colorDe(/Deuda total/)).toBe(null)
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

it('gastos recurrentes solo enseña los pagos de los próximos 30 días', async () => {
  const en = (dias: number) => {
    const d = new Date()
    d.setDate(d.getDate() + dias)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const pago = (id: number, nombre: string, fechaProximoPago: string) =>
    ({ id, nombre, fechaProximoPago, importeActual: 10, active: true, frecuencia: 'MENSUAL', tipoPago: 'RECURRENTE' })
  api.recurrentes.mockResolvedValue([pago(1, 'Gimnasio', en(5)), pago(2, 'Seguro', en(90))] as never)
  renderApp(<RecurrentesWidget />)
  expect(await screen.findByText('Gimnasio')).toBeInTheDocument()
  expect(screen.queryByText('Seguro')).toBeNull()
  expect(screen.getByText('20,00 €').getAttribute('style')).toContain('--baja')
})

it('el importe más largo del resumen decide el tamaño de las cifras, para que quepa entero', async () => {
  resumen(-1234567.89, 70)
  renderApp(<MetricsWidget />)
  const cifra = await screen.findByText('-1.234.567,89 €')
  expect(cifra.closest('section')!.style.getPropertyValue('--n')).toBe(String('-1.234.567,89 €'.length))
})
