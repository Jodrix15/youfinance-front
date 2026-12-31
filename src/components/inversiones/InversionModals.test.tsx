import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditarInversionModal } from '@/components/inversiones/InversionModals'
import { hoyISO } from '@/lib/fecha'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import type { InversionResponse } from '@/types/api'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: { cuentasInversion: vi.fn(), actualizarInversion: vi.fn() },
}))
const api = vi.mocked(financeApi)
const posicion = {
  id: 7, nombre: 'MSCI World', categoriaNombre: 'Fondos', cuentaId: 3, cuentaNombre: 'Broker',
  capitalAportado: 100, capitalTotal: 120,
} as InversionResponse

beforeEach(() => {
  api.cuentasInversion.mockReset().mockResolvedValue([{ id: 3, nombre: 'Broker', efectivo: 500 }] as never)
  api.actualizarInversion.mockReset().mockResolvedValue({} as never)
})

it('la aportación que sale del efectivo lleva la fecha elegida, nunca futura', async () => {
  const user = userEvent.setup()
  const cerrar = vi.fn()
  renderApp(<EditarInversionModal inversion={posicion} onClose={cerrar} />)
  await user.type(screen.getByPlaceholderText('Opcional'), '50')
  const casilla = await screen.findByRole('checkbox')
  await screen.findByText(/500,00/)
  if (!(casilla as HTMLInputElement).checked) await user.click(casilla)

  const fecha = screen.getByLabelText('Fecha de la aportación')
  expect(fecha).toHaveValue(hoyISO())
  fireEvent.change(fecha, { target: { value: '2999-01-01' } })
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(await screen.findByText('Indica una fecha que no sea futura.')).toBeInTheDocument()
  expect(api.actualizarInversion).not.toHaveBeenCalled()

  fireEvent.change(fecha, { target: { value: '2026-03-05' } })
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(cerrar).toHaveBeenCalled())
  expect(JSON.stringify(api.actualizarInversion.mock.calls[0])).toContain('"fecha":"2026-03-05"')
})
