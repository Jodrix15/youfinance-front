import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { authApi, userApi } from '@/lib/finance'
import { USER_KEY } from '@/lib/sesion'
import { renderApp } from '@/test/render'
import { AuthProvider, useAuth } from './AuthContext'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
  userApi: { me: vi.fn() },
}))

const perfil = {
  username: 'ana',
  role: 'ROLE_USER',
  email: null,
  fotoPerfil: null,
  moneda: 'EUR',
  idioma: 'es',
}

function Pantalla() {
  const { user, logout } = useAuth()
  return (
    <>
      <p>{user ? `Hola ${user.username}` : 'Sin sesión'}</p>
      <button onClick={logout}>Salir</button>
    </>
  )
}

const abrir = () =>
  renderApp(
    <AuthProvider>
      <Pantalla />
    </AuthProvider>,
  )

describe('sesión', () => {
  beforeEach(() => {
    localStorage.setItem(USER_KEY, JSON.stringify(perfil))
    vi.mocked(userApi.me).mockReset().mockResolvedValue(perfil as never)
    vi.mocked(authApi.logout).mockReset().mockResolvedValue(undefined as never)
  })

  it('al salir no deja datos de quien estaba, aunque falle el servidor', async () => {
    vi.mocked(authApi.logout).mockRejectedValue(new Error('sin red'))
    localStorage.setItem('yf-rango.ana', '{}')
    const { client } = abrir()
    client.setQueryData(['cuentas'], [{ saldo: 1000 }])

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))

    expect(screen.getByText('Sin sesión')).toBeInTheDocument()
    expect(authApi.logout).toHaveBeenCalled()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
    expect(localStorage.getItem('yf-rango.ana')).toBeNull()
    expect(client.getQueryData(['cuentas'])).toBeUndefined()
  })

  it('si al abrir la app la sesión ya no vale, la cierra', async () => {
    vi.mocked(userApi.me).mockRejectedValue(new Error('401'))
    abrir()
    await waitFor(() => expect(screen.getByText('Sin sesión')).toBeInTheDocument())
    expect(localStorage.getItem(USER_KEY)).toBeNull()
  })
})
