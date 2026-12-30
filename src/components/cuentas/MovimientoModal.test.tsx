import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { hoyISO } from '@/lib/fecha'
import { renderApp } from '@/test/render'
import MovimientoModal from './MovimientoModal'

vi.mock('@/lib/finance', () => ({
  authApi: {},
  userApi: {},
  financeApi: { cuentas: vi.fn(), categorias: vi.fn(), crearTransaccion: vi.fn() },
}))
const api = vi.mocked(financeApi)

beforeEach(() => {
  api.cuentas.mockReset().mockResolvedValue([
    { id: 5, nombreCuenta: 'Broker', tipo: 'INVERSION' },
    { id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE' },
    { id: 2, nombreCuenta: 'Ahorro', tipo: 'CORRIENTE' },
  ] as never)
  api.categorias.mockReset().mockResolvedValue([
    { id: 3, nombre: 'Comida', tipo: 'GASTO', origenIngreso: null },
    { id: 6, nombre: 'Dividendos', tipo: 'INGRESO', origenIngreso: 'INVERSION' },
  ] as never)
  api.crearTransaccion.mockReset().mockResolvedValue({} as never)
})

const campo = (name: string) => screen.getByRole('button', { name })
async function elegir(user: ReturnType<typeof userEvent.setup>, nombre: string, opcion: string) {
  await user.click(campo(nombre))
  // Select elige en mousedown, no en click.
  fireEvent.mouseDown(await screen.findByRole('option', { name: opcion }))
}

describe('añadir un movimiento desde cualquier pantalla', () => {
  it('empieza en el importe, guarda en la cuenta elegida y la recuerda', async () => {
    const user = userEvent.setup()
    const cerrar = vi.fn()
    const { unmount } = renderApp(<MovimientoModal onClose={cerrar} />)
    // Sin nada recordado propone la primera corriente, no la de inversión.
    await waitFor(() => expect(campo('Cuenta')).toHaveTextContent('Diario'))
    await waitFor(() => expect(screen.getByLabelText('Importe')).toHaveFocus())
    await user.keyboard('12.5')
    await elegir(user, 'Categoría', 'Comida')
    await elegir(user, 'Cuenta', 'Ahorro')
    expect(campo('Categoría')).toHaveTextContent('Comida')
    await user.click(campo('Añadir movimiento'))
    await waitFor(() => expect(cerrar).toHaveBeenCalled())
    expect(api.crearTransaccion).toHaveBeenCalledWith(2, {
      tipoMovimiento: 'GASTO',
      categoriaId: 3,
      importe: 12.5,
      descripcion: undefined,
      fecha: hoyISO(),
    })

    unmount()
    renderApp(<MovimientoModal onClose={cerrar} />)
    await waitFor(() => expect(campo('Cuenta')).toHaveTextContent('Ahorro'))
  })

  it('dentro de una cuenta propone esa', async () => {
    localStorage.setItem('yf-ultima-cuenta', '1')
    renderApp(<MovimientoModal cuentaId={2} onClose={() => {}} />)
    await waitFor(() => expect(campo('Cuenta')).toHaveTextContent('Ahorro'))
  })

  it('al pasar a una cuenta de inversión no deja apuntar gastos', async () => {
    const user = userEvent.setup()
    renderApp(<MovimientoModal onClose={() => {}} />)
    await waitFor(() => expect(campo('Cuenta')).toHaveTextContent('Diario'))
    await elegir(user, 'Categoría', 'Comida')
    await elegir(user, 'Cuenta', 'Broker')
    expect(campo('Tipo')).toHaveTextContent('Ingreso')
    expect(campo('Categoría')).toHaveTextContent('Selecciona categoría')
    await user.click(campo('Tipo'))
    expect(screen.queryByRole('option', { name: 'Gasto' })).not.toBeInTheDocument()
  })

  it('sin cuentas manda a crear una', async () => {
    api.cuentas.mockResolvedValue([])
    renderApp(<MovimientoModal onClose={() => {}} />)
    expect(await screen.findByRole('link', { name: 'Crear una cuenta' })).toHaveAttribute('href', '/cuentas')
    expect(screen.queryByRole('button', { name: 'Añadir movimiento' })).not.toBeInTheDocument()
  })
})
