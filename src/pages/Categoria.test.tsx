import { beforeEach, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { financeApi } from '@/lib/finance'
import { claveMes, mesDe, sumarMeses } from '@/lib/gastos'
import { renderApp } from '@/test/render'
import Categoria from './Categoria'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  huchasApi: { resumen: async () => ({ huchas: [], cuentas: [] }), deCuenta: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: { categorias: vi.fn(), movimientos: vi.fn(), cuentas: vi.fn(), partirMovimiento: vi.fn() },
}))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
type Grafico = { data: { datasets: { data: number[] }[] }; options: { onClick: (e: unknown, p: { index: number }[]) => void } }
const grafico = vi.hoisted(() => ({ props: null as unknown }))
vi.mock('react-chartjs-2', () => ({
  Bar: (p: unknown) => {
    grafico.props = p
    return null
  },
}))
const api = vi.mocked(financeApi)

const mes = (n: number) => claveMes(sumarMeses(mesDe(new Date()), n))
const base = {
  cuentaId: 1, cuentaNombre: 'Diario', tipoMovimiento: 'GASTO', categoriaId: 3, categoriaNombre: 'Comida',
  transferenciaId: null, cuentaContrapartidaId: null, cuentaContrapartidaNombre: null,
}
const compra = { ...base, id: 1, importe: -96, descripcion: 'Compra', fechaTransaccion: `${mes(0)}-01` }

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset())
  api.cuentas.mockResolvedValue([{ id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE', saldo: 100 }] as never)
  api.categorias.mockResolvedValue([
    { id: 3, nombre: 'Comida', tipo: 'GASTO', origenIngreso: null, color: null },
    { id: 4, nombre: 'Ocio', tipo: 'GASTO', origenIngreso: null, color: null },
  ] as never)
  api.movimientos.mockResolvedValue([
    compra,
    { ...base, id: 2, importe: -40, descripcion: 'Mercado', fechaTransaccion: `${mes(-1)}-10` },
    { ...base, id: 3, importe: -20, descripcion: 'Antiguo', fechaTransaccion: `${mes(-20)}-10` },
    { ...base, id: 4, importe: -9, descripcion: 'Cine', categoriaId: 4, fechaTransaccion: `${mes(0)}-01` },
  ] as never)
  api.partirMovimiento.mockResolvedValue(undefined as never)
})

function abrir(ruta = '/categorias/3') {
  const user = userEvent.setup()
  renderApp(
    <Routes>
      <Route path="/categorias/:id" element={<Categoria />} />
    </Routes>,
    ruta,
  )
  return user
}

it('enseña solo lo suyo de los últimos doce meses y al pulsar una barra, ese mes', async () => {
  abrir()
  expect(await screen.findByRole('button', { name: /Mercado/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Compra/ })).toBeInTheDocument()
  expect(screen.queryByText('Antiguo')).toBeNull()
  expect(screen.queryByText('Cine')).toBeNull()
  const g = () => grafico.props as Grafico
  expect(g().data.datasets[0].data.slice(-2)).toEqual([40, 96])
  act(() => g().options.onClick({}, [{ index: 10 }]))
  expect(screen.queryByRole('button', { name: /Compra/ })).toBeNull()
  act(() => g().options.onClick({}, [{ index: 10 }]))
  expect(screen.getByRole('button', { name: /Compra/ })).toBeInTheDocument()
})

it('una categoría que no existe lo dice', async () => {
  abrir('/categorias/99')
  expect(await screen.findByText('Esta categoría ya no existe.')).toBeInTheDocument()
})

it('parte un movimiento: la primera parte se queda con lo que sobra', async () => {
  const user = abrir()
  await user.click(await screen.findByRole('button', { name: /Compra/ }))
  await user.click(screen.getByRole('button', { name: 'Partir en varias categorías' }))
  const v = screen.getByRole('dialog', { name: /Partir/ })
  await user.type(within(v).getByLabelText('Importe de la parte 2'), '96')
  await user.click(within(v).getByLabelText('Categoría de la parte 2'))
  await user.click(screen.getByRole('option', { name: 'Ocio' }))
  await user.click(within(v).getByRole('button', { name: 'Partir' }))
  expect(within(v).getByRole('alert')).toHaveTextContent('se quedaría sin nada')
  await user.clear(within(v).getByLabelText('Importe de la parte 2'))
  await user.type(within(v).getByLabelText('Importe de la parte 2'), '24.10')
  expect(within(v).getByLabelText('Lo que queda en la parte 1')).toHaveTextContent('71,90')
  await user.click(within(v).getByRole('button', { name: 'Partir' }))
  await waitFor(() =>
    expect(api.partirMovimiento).toHaveBeenCalledWith(1, [
      { categoriaId: 3, importe: 71.9, descripcion: 'Compra' },
      { categoriaId: 4, importe: 24.1, descripcion: 'Compra' },
    ]),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('con cambios sin guardar no deja partir', async () => {
  const user = abrir()
  await user.click(await screen.findByRole('button', { name: /Compra/ }))
  // Directo al campo: al abrirse, la ventana aún está llevando el foco al primero.
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'x' } })
  expect(screen.getByRole('button', { name: 'Partir en varias categorías' })).toBeDisabled()
})
