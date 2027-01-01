import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { authApi, userApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import Login from './Login'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
  userApi: { me: vi.fn() },
  financeApi: {},
}))

const perfil = {
  username: 'ana',
  role: 'ROLE_USER',
  email: null,
  fotoPerfil: null,
  moneda: 'EUR',
  idioma: 'es',
}

function abrir() {
  renderApp(
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<p>Inicio</p>} />
      </Routes>
    </AuthProvider>,
    '/login',
  )
}

async function rellenar() {
  const user = userEvent.setup()
  await user.type(screen.getByPlaceholderText('tu usuario'), 'ana')
  await user.type(document.querySelector('input[type="password"]')!, 'secreta1')
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('entrar', () => {
  beforeEach(() => {
    vi.mocked(authApi.login).mockReset()
    vi.mocked(userApi.me).mockReset().mockResolvedValue(perfil as never)
  })

  it('manda usuario y contraseña y va al inicio', async () => {
    vi.mocked(authApi.login).mockResolvedValue(perfil as never)
    abrir()
    await rellenar()
    expect(await screen.findByText('Inicio')).toBeInTheDocument()
    expect(authApi.login).toHaveBeenCalledWith({ username: 'ana', password: 'secreta1' })
  })

  it('no guarda ni la contraseña ni un token en el navegador', async () => {
    vi.mocked(authApi.login).mockResolvedValue({ ...perfil, token: 'jwt-de-prueba' } as never)
    abrir()
    await rellenar()
    await screen.findByText('Inicio')
    const guardado = JSON.stringify({ ...localStorage })
    expect(guardado).not.toContain('secreta1')
    expect(guardado).not.toContain('jwt-de-prueba')
  })

  it('si falla enseña el motivo y se queda en la pantalla', async () => {
    vi.mocked(authApi.login).mockRejectedValue(
      new AxiosError('401', undefined, undefined, undefined, {
        status: 401,
        data: { detail: 'Usuario o contraseña incorrectos' },
      } as AxiosResponse),
    )
    abrir()
    await rellenar()
    expect(await screen.findByText('Usuario o contraseña incorrectos')).toBeInTheDocument()
    expect(screen.queryByText('Inicio')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })
})
