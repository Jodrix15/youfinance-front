import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { financeApi } from '@/lib/finance'
import { formatEur, setImportesOcultos } from '@/lib/format'
import { alternarImportes, useImportesOcultos } from '@/lib/privacidad'
import { renderApp } from '@/test/render'
import Buscador from './Buscador'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { cuentas: vi.fn(), categorias: vi.fn() },
}))
const api = vi.mocked(financeApi)

function Donde() {
  const { pathname, search } = useLocation()
  return <p data-testid="donde">{pathname + search}</p>
}

const nuevo = vi.fn()
const cerrar = vi.fn()
async function abrir() {
  renderApp(
    <>
      <Buscador onNuevoMovimiento={nuevo} onClose={cerrar} />
      <Donde />
    </>,
    '/deudas',
  )
  return userEvent.setup()
}

beforeEach(() => {
  api.cuentas.mockResolvedValue([{ id: 2, nombreCuenta: 'Ahorro' }] as never)
  api.categorias.mockResolvedValue([{ id: 7, nombre: 'Alimentación', tipo: 'GASTO' }] as never)
})
afterEach(() => setImportesOcultos(false))

it('encuentra sin acentos y Enter abre el primero', async () => {
  const user = await abrir()
  await user.type(screen.getByRole('combobox'), 'alimentacion')
  await screen.findByRole('option', { name: /Alimentación/ })
  await user.keyboard('{Enter}')
  expect(screen.getByTestId('donde')).toHaveTextContent('/categorias/7')
  expect(cerrar).toHaveBeenCalled()
})

it('con las flechas se llega a buscar el texto en los movimientos', async () => {
  const user = await abrir()
  await user.type(screen.getByRole('combobox'), 'Bar & café')
  await user.keyboard('{ArrowUp}{Enter}')
  expect(screen.getByTestId('donde')).toHaveTextContent('/movimientos?q=Bar%20%26%20caf%C3%A9')
})

it('las cuentas abren sus movimientos y también hay acciones', async () => {
  const user = await abrir()
  await user.type(screen.getByRole('combobox'), 'ahorro')
  await user.click(await screen.findByRole('option', { name: /AhorroCuenta/ }))
  expect(screen.getByTestId('donde')).toHaveTextContent('/movimientos?cuenta=2')
  await user.clear(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: /Añadir movimiento/ }))
  expect(nuevo).toHaveBeenCalled()
})

it('ocultar los importes tapa las cifras y se recuerda', async () => {
  function Saldo() {
    setImportesOcultos(useImportesOcultos())
    return <p data-testid="saldo">{formatEur(-1234.5)}</p>
  }
  const user = userEvent.setup()
  renderApp(<><button onClick={alternarImportes}>x</button><Saldo /></>)
  expect(screen.getByTestId('saldo')).toHaveTextContent('1234,50')
  await user.click(screen.getByText('x'))
  expect(screen.getByTestId('saldo')).toHaveTextContent(/^•••• €$/)
  expect(localStorage.getItem('yf-importes-ocultos')).toBe('1')
  await user.click(screen.getByText('x'))
  expect(screen.getByTestId('saldo')).toHaveTextContent('1234,50')
})
