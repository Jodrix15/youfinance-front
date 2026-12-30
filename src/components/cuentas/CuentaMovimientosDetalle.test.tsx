import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { hoyISO } from '@/lib/fecha'
import { renderApp } from '@/test/render'
import type { CuentaResponse } from '@/types/api'
import CuentaMovimientosDetalle from './CuentaMovimientosDetalle'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: {
    cuentas: vi.fn(),
    categorias: vi.fn(),
    movimientosPaginados: vi.fn(),
    crearTransaccion: vi.fn(),
    actualizarTransaccion: vi.fn(),
    crearCategoria: vi.fn(),
  },
}))

const cuenta = { id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE', saldo: 100 } as CuentaResponse
const compra = {
  id: 7,
  tipoMovimiento: 'GASTO',
  importe: -12.5,
  descripcion: 'Mercado',
  fechaTransaccion: '2026-05-03',
  categoriaId: 3,
  categoriaNombre: 'Comida',
}
const api = vi.mocked(financeApi)

beforeEach(() => {
  api.cuentas.mockReset().mockResolvedValue([cuenta])
  api.categorias.mockReset().mockResolvedValue([
    { id: 3, nombre: 'Comida', tipo: 'GASTO', origenIngreso: null, color: null },
    { id: 4, nombre: 'Nómina', tipo: 'INGRESO', origenIngreso: 'ACTIVO', color: null },
  ] as never)
  api.movimientosPaginados.mockReset().mockResolvedValue({
    contenido: [compra],
    totalPaginas: 1,
    totalElementos: 1,
    ingresos: 0,
    gastos: 12.5,
    diferencia: -12.5,
  } as never)
  api.crearTransaccion.mockReset().mockResolvedValue({} as never)
  api.actualizarTransaccion.mockReset().mockResolvedValue({} as never)
  api.crearCategoria.mockReset().mockResolvedValue({ id: 9 } as never)
})

async function abrir() {
  const user = userEvent.setup()
  renderApp(<CuentaMovimientosDetalle cuenta={cuenta} onBack={() => {}} />)
  await screen.findByText('Mercado')
  return user
}
const importe = () => screen.getByPlaceholderText('0,00')
const guardar = (nombre: string) =>
  screen.getAllByRole('button', { name: nombre }).find((b) => b.getAttribute('type') === 'submit')!

async function elegir(user: ReturnType<typeof userEvent.setup>, campo: string, opcion: string) {
  await user.click(screen.getByRole('button', { name: campo }))
  // Select elige en mousedown, no en click.
  fireEvent.mouseDown(await screen.findByRole('option', { name: opcion }))
}

describe('movimientos de una cuenta', () => {
  it('añade un gasto, cierra el formulario y vuelve a pedir la lista', async () => {
    const user = await abrir()
    await user.click(screen.getByRole('button', { name: '+ Añadir movimiento' }))
    await elegir(user, 'Categoría', 'Comida')
    await user.type(importe(), '20.35')
    await user.type(screen.getByPlaceholderText('Opcional'), 'Pan')
    const antes = api.movimientosPaginados.mock.calls.length
    await user.click(guardar('Añadir movimiento'))

    await waitFor(() =>
      expect(api.crearTransaccion).toHaveBeenCalledWith(1, {
        tipoMovimiento: 'GASTO',
        categoriaId: 3,
        importe: 20.35,
        descripcion: 'Pan',
        fecha: hoyISO(),
      }),
    )
    await waitFor(() => expect(screen.queryByPlaceholderText('0,00')).not.toBeInTheDocument())
    await waitFor(() => expect(api.movimientosPaginados.mock.calls.length).toBeGreaterThan(antes))
  })

  it('no envía nada sin importe o sin categoría', async () => {
    const user = await abrir()
    await user.click(screen.getByRole('button', { name: '+ Añadir movimiento' }))
    await user.click(guardar('Añadir movimiento'))
    expect(await screen.findByText('El importe debe ser mayor que 0.')).toBeInTheDocument()
    await user.type(importe(), '5')
    await user.click(guardar('Añadir movimiento'))
    expect(await screen.findByText('Indica una categoría.')).toBeInTheDocument()
    expect(api.crearTransaccion).not.toHaveBeenCalled()
  })

  it('crea la categoría si es nueva y la usa en el movimiento', async () => {
    const user = await abrir()
    await user.click(screen.getByRole('button', { name: '+ Añadir movimiento' }))
    await elegir(user, 'Categoría', '＋ Crear nueva categoría')
    await user.type(screen.getByPlaceholderText('Nombre de la nueva categoría'), 'Ocio')
    await user.type(importe(), '8')
    await user.click(guardar('Añadir movimiento'))
    await waitFor(() => expect(api.crearTransaccion).toHaveBeenCalled())
    expect(api.crearCategoria).toHaveBeenCalledWith({
      nombre: 'Ocio',
      tipo: 'GASTO',
      origenIngreso: undefined,
    })
    expect(api.crearTransaccion.mock.calls[0][1]).toMatchObject({ categoriaId: 9, importe: 8 })
  })

  it('edita un movimiento partiendo de sus datos', async () => {
    const user = await abrir()
    await user.click(screen.getByText('Mercado'))
    expect(importe()).toHaveValue(12.5)
    await user.clear(importe())
    await user.type(importe(), '15')
    await user.click(guardar('Guardar cambios'))
    await waitFor(() =>
      expect(api.actualizarTransaccion).toHaveBeenCalledWith(1, 7, {
        tipoMovimiento: 'GASTO',
        categoriaId: 3,
        importe: 15,
        descripcion: 'Mercado',
        fecha: '2026-05-03',
      }),
    )
    expect(api.crearTransaccion).not.toHaveBeenCalled()
  })

  it('si el servidor falla conserva lo escrito', async () => {
    api.crearTransaccion.mockRejectedValue(new Error('fallo'))
    const user = await abrir()
    await user.click(screen.getByRole('button', { name: '+ Añadir movimiento' }))
    await elegir(user, 'Categoría', 'Comida')
    await user.type(importe(), '20')
    await user.click(guardar('Añadir movimiento'))
    await waitFor(() => expect(api.crearTransaccion).toHaveBeenCalled())
    await waitFor(() => expect(guardar('Añadir movimiento')).toBeEnabled())
    expect(importe()).toHaveValue(20)
  })

  it('agrupa por día con el total que da el servidor, no el de la página', async () => {
    api.movimientosPaginados.mockResolvedValue({
      contenido: [
        compra,
        { ...compra, id: 8, descripcion: 'Café', importe: -2 },
        { ...compra, id: 9, descripcion: 'Ahorro', tipoMovimiento: 'TRANSFERENCIA', importe: -50, fechaTransaccion: '2026-05-02' },
      ],
      totalPaginas: 2,
      totalElementos: 21,
      dias: [
        { fecha: '2026-05-03', movimientos: 3, total: -20 },
        { fecha: '2026-05-02', movimientos: 1, total: null },
      ],
    } as never)
    await abrir()
    const dias = screen.getAllByRole('rowheader').map((h) => h.closest('tr')!.textContent)
    expect(dias).toHaveLength(2)
    expect(dias[0]).toMatch(/^Domingo 3 de mayo.* · 3 movimientos−20,00\s€$/)
    expect(dias[1]).toMatch(/^Sábado 2 de mayo.* · 1 movimiento$/)
  })

  it('ordenada por importe no agrupa y enseña la fecha de cada fila', async () => {
    const user = await abrir()
    expect(screen.queryByText('2026-05-03')).not.toBeInTheDocument()
    await user.click(screen.getByRole('columnheader', { name: /Importe/ }))
    expect(await screen.findByText('2026-05-03')).toBeInTheDocument()
    expect(screen.queryByRole('rowheader')).not.toBeInTheDocument()
  })
})
