import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider } from '@/context/AuthContext'
import { userApi } from '@/lib/finance'
import { USER_KEY } from '@/lib/sesion'
import { renderApp } from '@/test/render'
import App from './App'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
  userApi: { me: vi.fn() },
  financeApi: {},
}))
// Aquí solo se prueba qué página abre cada ruta, no el contenido de la app.
vi.mock('@/components/layout/AppShell', async () => {
  const { Outlet } = await import('react-router-dom')
  return { default: () => <Outlet /> }
})
vi.mock('@/pages/Dashboard', () => ({ default: () => <p>Mi panel</p> }))

const perfil = {
  username: 'ana',
  role: 'ROLE_USER',
  email: null,
  fotoPerfil: null,
  moneda: 'EUR',
  idioma: 'es',
}

function abrir(ruta: string) {
  renderApp(
    <AuthProvider>
      <App />
    </AuthProvider>,
    ruta,
  )
}

const titular = () => screen.findByRole('heading', { name: 'Todo tu dinero, de un vistazo' })

describe('página de entrada', () => {
  beforeEach(() => {
    vi.mocked(userApi.me).mockReset().mockResolvedValue(perfil as never)
  })

  it('sin sesión enseña la portada', async () => {
    abrir('/')
    expect(await titular()).toBeInTheDocument()
  })

  it('con sesión va directa al panel', async () => {
    localStorage.setItem(USER_KEY, JSON.stringify(perfil))
    abrir('/')
    expect(await screen.findByText('Mi panel')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /de un vistazo/ })).not.toBeInTheDocument()
  })

  it('sin sesión, una página privada pide entrar', async () => {
    abrir('/cuentas')
    expect(await screen.findByText('Bienvenido de nuevo')).toBeInTheDocument()
  })

  it('«Tengo un código» abre el alta y el logo vuelve a la portada', async () => {
    const user = userEvent.setup()
    abrir('/')
    await titular()
    await user.click(screen.getAllByRole('link', { name: 'Tengo un código' })[0])
    expect(await screen.findByText('Código de invitación')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /volver a la portada/ }))
    expect(await titular()).toBeInTheDocument()
  })

  it('«Entrar» abre el inicio de sesión', async () => {
    const user = userEvent.setup()
    abrir('/')
    await titular()
    await user.click(screen.getAllByRole('link', { name: 'Entrar' })[0])
    expect(await screen.findByText('Bienvenido de nuevo')).toBeInTheDocument()
  })
})

describe('muestras de la portada', () => {
  it('quita y pone widgets', async () => {
    const user = userEvent.setup()
    abrir('/')
    await titular()
    const boton = within(screen.getByRole('group', { name: 'Widgets del panel' })).getByRole(
      'button',
      { name: 'Distribución' },
    )
    expect(screen.getByText('Distribución del patrimonio')).toBeInTheDocument()
    await user.click(boton)
    expect(screen.queryByText('Distribución del patrimonio')).not.toBeInTheDocument()
    await user.click(boton)
    expect(screen.getByText('Distribución del patrimonio')).toBeInTheDocument()
  })

  it('apunta un gasto de prueba', async () => {
    const user = userEvent.setup()
    abrir('/')
    await titular()
    await user.click(screen.getByRole('button', { name: '+ Movimiento' }))
    await user.clear(screen.getByLabelText('Importe'))
    await user.type(screen.getByLabelText('Importe'), '7,5')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.getByText('Palomitas')).toBeInTheDocument())
    expect(screen.getByText('−7,50 €')).toBeInTheDocument()
  })
})
