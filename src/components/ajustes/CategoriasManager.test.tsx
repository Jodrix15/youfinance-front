import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import CategoriasManager from './CategoriasManager'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    categorias: vi.fn(),
    gruposCategorias: vi.fn(),
    usosCategorias: vi.fn(),
    crearCategoria: vi.fn(),
    actualizarCategoria: vi.fn(),
    eliminarCategoria: vi.fn(),
    ordenarCategorias: vi.fn(),
    crearGrupoCategorias: vi.fn(),
    actualizarGrupoCategorias: vi.fn(),
    eliminarGrupoCategorias: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const cat = (id: number, nombre: string, resto = {}) => ({
  id, nombre, tipo: 'GASTO', origenIngreso: null, color: null, grupoId: null, grupoNombre: null, icono: null, ...resto,
})
const uso = (categoriaId: number, resto = {}) => ({
  categoriaId, movimientos: 0, recurrentes: 0, inversiones: 0, presupuestos: 0, soloFamiliaInversion: false, ...resto,
})
const ingreso = (origenIngreso: string) => ({ tipo: 'INGRESO', origenIngreso })

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset().mockResolvedValue(undefined as never))
  api.categorias.mockResolvedValue([
    cat(1, 'Luz', { grupoId: 7, grupoNombre: 'Casa', icono: 'lightning-charge' }),
    cat(2, 'Comida'),
    cat(3, 'Súper'),
    cat(4, 'Nómina', ingreso('ACTIVO')),
    cat(5, 'Dividendos', ingreso('INVERSION')),
    cat(6, 'Intereses', ingreso('INVERSION')),
  ] as never)
  api.gruposCategorias.mockResolvedValue([{ id: 7, nombre: 'Casa', tipo: 'GASTO' }])
  api.usosCategorias.mockResolvedValue([
    uso(3, { movimientos: 12, recurrentes: 1, presupuestos: 2 }),
    uso(5, { movimientos: 1, soloFamiliaInversion: true }),
    uso(1, { recurrentes: 1 }),
  ])
})

async function abrir() {
  const user = userEvent.setup()
  renderApp(<CategoriasManager />)
  await screen.findByRole('link', { name: 'Ver 12 movimientos de Súper' })
  return user
}
const boton = (name: string) => screen.getByRole('button', { name })
const opciones = () => screen.getAllByRole('option').map((o) => o.textContent)

it('el número de movimientos lleva a Movimientos ya filtrado', async () => {
  await abrir()
  expect(screen.getByRole('link', { name: 'Ver 12 movimientos de Súper' })).toHaveAttribute(
    'href', '/movimientos?categoria=3',
  )
  expect(screen.getByRole('link', { name: 'Súper' })).toHaveAttribute('href', '/categorias/3')
  expect(within(screen.getByText('Luz').closest('li')!).getByText('Sin movimientos')).toBeInTheDocument()
  expect(within(screen.getByText('Comida').closest('li')!).getByText('Sin usar')).toBeInTheDocument()
})

it('al eliminar una en uso pide a cuál pasar lo que tiene', async () => {
  const user = await abrir()
  await user.click(boton('Eliminar Súper'))
  const ventana = within(await screen.findByRole('dialog', { name: 'Eliminar «Súper»' }))
  expect(ventana.getByText(/12.movimientos, 1.pago recurrente y 2.presupuestos/)).toBeInTheDocument()
  expect(ventana.getByRole('button', { name: 'Pasar y eliminar' })).toBeDisabled()
  await user.click(ventana.getByRole('button', { name: 'Categoría de destino' }))
  expect(opciones()).toEqual(['Luz', 'Comida'])
  fireEvent.mouseDown(screen.getByRole('option', { name: 'Comida' }))
  await user.click(ventana.getByRole('button', { name: 'Pasar y eliminar' }))
  await waitFor(() => expect(api.eliminarCategoria).toHaveBeenCalledWith(3, 2))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('con ingresos en cuentas de inversión solo ofrece las de esa familia', async () => {
  const user = await abrir()
  await user.click(boton('Eliminar Dividendos'))
  await user.click(await screen.findByRole('button', { name: 'Categoría de destino' }))
  expect(opciones()).toEqual(['Intereses'])
})

it('una que no usa nada se elimina con una confirmación', async () => {
  const user = await abrir()
  await user.click(boton('Eliminar Comida'))
  await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
  await waitFor(() => expect(api.eliminarCategoria).toHaveBeenCalledWith(2, undefined))
})

it('con las flechas guarda el orden completo y conserva el foco', async () => {
  const user = await abrir()
  boton('Mover Comida').focus()
  await user.keyboard('{ArrowUp}')
  await waitFor(() =>
    expect(api.ordenarCategorias).toHaveBeenCalledWith({
      tipo: 'GASTO',
      grupos: [{ grupoId: 7, categorias: [1, 2] }, { grupoId: null, categorias: [3] }],
    }),
  )
  await waitFor(() => expect(boton('Mover Comida')).toHaveFocus())
})

it('crea una categoría dentro de un grupo y con icono', async () => {
  const user = await abrir()
  await user.click(boton('Añadir categoría en Casa'))
  await user.type(await screen.findByPlaceholderText('Ej: Alimentación'), 'Agua')
  await user.type(screen.getByRole('searchbox', { name: 'Buscar icono' }), 'agua')
  await user.click(boton('Agua'))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Añadir categoría' }))
  await waitFor(() =>
    expect(api.crearCategoria).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Agua', tipo: 'GASTO', grupoId: 7, icono: 'droplet' }),
    ),
  )
})

it('eliminar un grupo avisa de que sus categorías no se borran', async () => {
  const user = await abrir()
  await user.click(boton('Eliminar el grupo Casa'))
  expect(await screen.findByText(/No se borra ninguna categoría: la que tiene se queda sin grupo/)).toBeInTheDocument()
  await user.click(boton('Eliminar grupo'))
  await waitFor(() => expect(api.eliminarGrupoCategorias).toHaveBeenCalledWith(7))
})
