import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { AuthProvider } from '@/context/AuthContext'
import { adminApi } from '@/lib/adminApi'
import { userApi } from '@/lib/finance'
import { USER_KEY } from '@/lib/sesion'
import Ajustes from '@/pages/Ajustes'
import { renderApp } from '@/test/render'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] }, authApi: {}, userApi: { me: vi.fn() }, financeApi: {} }))
vi.mock('@/lib/adminApi', () => ({
  adminApi: { usuarios: vi.fn(), contrasenaTemporal: vi.fn() },
}))

function abrir(role: string) {
  const perfil = { username: 'jefa', role, email: null, fotoPerfil: null, moneda: 'EUR', idioma: 'es' }
  localStorage.setItem(USER_KEY, JSON.stringify(perfil))
  vi.mocked(userApi.me).mockReset().mockResolvedValue(perfil as never)
  renderApp(
    <AuthProvider>
      <Ajustes />
    </AuthProvider>,
  )
}

async function generar() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Usuarios' }))
  await user.click(await screen.findByRole('button', { name: 'Contraseña temporal para ana' }))
  await user.type(screen.getByLabelText('Tu contraseña, para confirmar'), 'la de jefa')
  await user.click(screen.getByRole('button', { name: 'Generar' }))
}

describe('contraseña temporal', () => {
  beforeEach(() => {
    vi.mocked(adminApi.usuarios).mockReset().mockResolvedValue([
      { id: '1', username: 'ana', role: 'ROLE_USER' },
      { id: '2', username: 'jefa', role: 'ROLE_ADMIN' },
    ])
    vi.mocked(adminApi.contrasenaTemporal).mockReset().mockResolvedValue('abcd-efgh-jkmn')
  })

  it('la genera y la enseña, y no ofrece cambiar la propia', async () => {
    abrir('ROLE_ADMIN')
    await generar()
    expect(await screen.findByText('abcd-efgh-jkmn')).toBeInTheDocument()
    expect(adminApi.contrasenaTemporal).toHaveBeenCalledWith('1', 'la de jefa')
    expect(screen.queryByRole('button', { name: /temporal para jefa/ })).not.toBeInTheDocument()
  })

  it('si la contraseña propia falla enseña el motivo', async () => {
    vi.mocked(adminApi.contrasenaTemporal).mockRejectedValue(
      new AxiosError('400', undefined, undefined, undefined, {
        status: 400,
        data: { detail: 'Tu contraseña no es correcta' },
      } as AxiosResponse),
    )
    abrir('ROLE_ADMIN')
    await generar()
    expect(await screen.findByText('Tu contraseña no es correcta')).toBeInTheDocument()
  })

  it('quien no es administrador no ve la sección', () => {
    abrir('ROLE_USER')
    expect(screen.queryByRole('button', { name: 'Usuarios' })).not.toBeInTheDocument()
  })
})
