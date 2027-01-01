import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PagarDeudaModal from '@/components/deudas/PagarDeudaModal'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import type { DeudaResponse } from '@/types/api'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { cuentas: vi.fn(), categorias: vi.fn(), pagarDeuda: vi.fn(), crearCategoria: vi.fn() },
}))
const api = vi.mocked(financeApi)
const deuda = {
  id: 5,
  nombreDeuda: 'Coche',
  cuota: 250,
  cantidadPendiente: 100,
} as DeudaResponse

beforeEach(() => {
  api.cuentas.mockReset().mockResolvedValue([
    { id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE' },
    { id: 2, nombreCuenta: 'Broker', tipo: 'INVERSION' },
  ] as never)
  api.categorias.mockReset().mockResolvedValue([{ id: 3, nombre: 'Préstamos', tipo: 'GASTO' }] as never)
  api.pagarDeuda.mockReset().mockResolvedValue({} as never)
})

describe('pagar una deuda', () => {
  it('propone la cuota sin pasarse, no ofrece cuentas de inversión y envía el pago', async () => {
    const user = userEvent.setup()
    const cerrar = vi.fn()
    renderApp(<PagarDeudaModal deuda={deuda} onClose={cerrar} />)
    const importe = screen.getByLabelText('Importe')
    expect(importe).toHaveValue(100)

    await waitFor(() => expect(api.cuentas).toHaveBeenCalled())
    await user.click(screen.getByRole('button', { name: 'Desde la cuenta' }))
    const diario = await screen.findByRole('option', { name: 'Diario' })
    expect(screen.queryByRole('option', { name: 'Broker' })).not.toBeInTheDocument()
    fireEvent.mouseDown(diario)

    await user.clear(importe)
    await user.type(importe, '100.01')
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))
    expect(await screen.findByText(/Como máximo puedes pagar/)).toBeInTheDocument()
    expect(api.pagarDeuda).not.toHaveBeenCalled()

    await user.clear(importe)
    await user.type(importe, '60')
    await user.click(screen.getByRole('button', { name: 'Categoría' }))
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Préstamos' }))
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))
    await waitFor(() => expect(cerrar).toHaveBeenCalled())
    expect(api.pagarDeuda).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ cuentaId: 1, categoriaId: 3, importe: 60 }),
    )
  })
})
