import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { AuthProvider } from '@/context/AuthContext'
import { userApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import Ajustes from './Ajustes'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: { me: vi.fn(), changePassword: vi.fn() },
  financeApi: {},
}))

const NUEVA = 'gato verde lunes'

async function cambiar(actual: string, nueva: string, repetida = nueva) {
  const user = userEvent.setup()
  renderApp(
    <AuthProvider>
      <Ajustes />
    </AuthProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'Seguridad' }))
  await screen.findByRole('button', { name: 'Actualizar contraseña' })
  const campos = document.querySelectorAll('input[type="password"]')
  await user.type(campos[0], actual)
  await user.type(campos[1], nueva)
  await user.type(campos[2], repetida)
  await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }))
  return campos
}

describe('cambiar la contraseña', () => {
  beforeEach(() => {
    vi.mocked(userApi.me).mockReset().mockResolvedValue({
      username: 'ana',
      role: 'ROLE_USER',
      email: null,
      fotoPerfil: null,
      moneda: 'EUR',
      idioma: 'es',
    } as never)
    vi.mocked(userApi.changePassword).mockReset().mockResolvedValue(undefined as never)
  })

  it('la envía y vacía los campos', async () => {
    const campos = await cambiar('la de antes', NUEVA)
    expect(userApi.changePassword).toHaveBeenCalledWith({
      currentPassword: 'la de antes',
      newPassword: NUEVA,
    })
    campos.forEach((c) => expect(c).toHaveValue(''))
  })

  it('no envía una corta ni una mal repetida', async () => {
    await cambiar('la de antes', 'nuevecara', 'otra')
    expect(screen.getByText('Mínimo 10 caracteres')).toBeInTheDocument()
    expect(screen.getByText('No coincide con la nueva contraseña')).toBeInTheDocument()
    expect(userApi.changePassword).not.toHaveBeenCalled()
  })

  it('enseña el motivo del servidor junto al campo', async () => {
    vi.mocked(userApi.changePassword).mockRejectedValue(
      new AxiosError('400', undefined, undefined, undefined, {
        status: 400,
        data: { detail: 'La nueva contraseña es demasiado fácil de adivinar' },
      } as AxiosResponse),
    )
    await cambiar('la de antes', 'qwertyuiop')
    expect(await screen.findByText(/demasiado fácil de adivinar/)).toBeInTheDocument()
  })
})
