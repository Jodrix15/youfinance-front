import { expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Deudas from '@/pages/Deudas'
import { ThemeProvider } from '@/context/ThemeContext'
import { renderApp } from '@/test/render'

vi.mock('react-chartjs-2', () => ({ Bar: () => null, Line: () => null, Doughnut: () => null }))
vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: {
    deudas: vi.fn().mockResolvedValue([
      { id: 1, nombreDeuda: 'Coche', acreedor: 'Banco', importe: 1000, interes: 5, importeTotal: 1050,
        cantidadPagada: 50, cantidadPendiente: 1000, cuota: 50, frecuencia: 'MENSUAL', tipo: null },
    ]),
    deudaResumen: vi.fn().mockResolvedValue({}),
  },
}))

it('el interés se presenta como total, no como TAE', async () => {
  renderApp(
    <ThemeProvider>
      <Deudas />
    </ThemeProvider>,
  )
  expect(await screen.findByText(/^5,0\s% de interés total$/)).toBeInTheDocument()
  expect(screen.queryByText(/TAE/)).not.toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: /Añadir|Nueva/ })[0])
  expect(await screen.findByLabelText('Interés total (%)')).toBeInTheDocument()
})
