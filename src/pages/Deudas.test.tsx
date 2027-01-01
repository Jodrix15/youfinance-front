import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Deudas from '@/pages/Deudas'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import type { DeudaResponse } from '@/types/api'

vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
vi.mock('react-chartjs-2', () => ({
  Doughnut: () => <div data-testid="tarta" />,
  Line: ({ data }: { data: { datasets: { label: string }[] } }) => <div data-testid="linea">{data.datasets.map((d) => d.label).join('|')}</div>,
}))
vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    deudas: vi.fn(), deudaResumen: vi.fn(), cambiosDeuda: vi.fn(), patrimonioEvolucion: vi.fn(),
    actualizarDeuda: vi.fn(), eliminarDeuda: vi.fn(), cuentas: vi.fn(), categorias: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const deuda = (id: number, nombreDeuda: string, mas: Partial<DeudaResponse> = {}): DeudaResponse => ({
  id, nombreDeuda, acreedor: 'Banco', importe: 1000, interes: 5, importeTotal: 1050, cantidadPagada: 50, cantidadPendiente: 1000,
  cuota: 50, frecuencia: 'MENSUAL', fechaInicio: '2026-01-10', fechaVencimiento: null, tipo: null, ...mas,
})

beforeEach(() => {
  vi.clearAllMocks()
  api.deudas.mockResolvedValue([
    deuda(3, 'Ordenador', { cantidadPagada: 1050, cantidadPendiente: 0 }),
    deuda(1, 'Coche', { tipo: 'COCHE' }),
    deuda(2, 'Máster', { acreedor: 'Escuela', interes: null as never, importeTotal: 3600, importe: 3600, cantidadPagada: 3590, cantidadPendiente: 10, cuota: 120, frecuencia: 'ANUAL' }),
  ])
  api.deudaResumen.mockResolvedValue({ totalPendiente: 1010, totalPagado: 4690, totalConIntereses: 5700, gastoMensualEstimado: 60, numeroDeudas: 3 })
  api.cambiosDeuda.mockResolvedValue([{ id: 1, tipo: 'PAGO', fecha: '2026-12-31', importe: -20, cuentaNombre: 'Diario' }])
  api.cuentas.mockResolvedValue([])
  api.categorias.mockResolvedValue([])
  api.actualizarDeuda.mockResolvedValue({} as never)
  api.eliminarDeuda.mockResolvedValue(undefined as never)
  api.patrimonioEvolucion.mockResolvedValue({
    inicioPedido: '2026-01-01', completoDesde: '2026-12-31', faltan: ['Coche'], fechas: ['2026-12-30', '2026-12-31', '2027-01-01'],
    total: [], cuentas: [], inversiones: [], deudas: [null, 1030, 1010], grupos: [], elementos: [{ clave: 'd-1', valores: [null, 1020, 1000] }],
  })
})

/** Intl separa el símbolo con un espacio duro. */
const texto = (e: HTMLElement) => (e.textContent ?? '').replace(/\u00a0/g, ' ')
const abrir = async () => {
  renderApp(<Deudas />)
  return screen.findByRole('region', { name: 'Mis deudas' })
}

describe('tabla', () => {
  it('ordena por pendiente, no da por pagado lo que aún debe y aparta las saldadas', async () => {
    const user = userEvent.setup()
    const tabla = await abrir()
    expect(within(tabla).getAllByRole('button', { name: /^(Coche|Máster)/ }).map((b) => b.textContent)).toEqual(['CocheCoche · Banco', 'MásterEscuela'])
    expect(texto(tabla)).toContain('99 %')
    expect(texto(tabla)).toContain('120,00 €/año')
    // 50 al mes y 120 al año.
    expect(texto(tabla)).toContain('60,00 €/mes')
    expect(texto(tabla)).not.toContain('TAE')
    expect(within(tabla).queryByText('Ordenador')).toBeNull()
    await user.click(within(tabla).getByRole('button', { name: /Saldadas \(1\)/ }))
    expect(within(tabla).getByText('Ordenador')).toBeInTheDocument()
    expect(within(tabla).queryByRole('button', { name: 'Pagar Ordenador' })).toBeNull()
  })

  it('agrupa por acreedor y ordena por nombre', async () => {
    const user = userEvent.setup()
    const tabla = await abrir()
    await user.click(within(tabla).getByRole('button', { name: 'Agrupar: Sin agrupar' }))
    await user.click(within(tabla).getByRole('button', { name: 'Por acreedor' }))
    expect(within(tabla).getByRole('button', { name: /Escuela \(1\)/ })).toHaveAttribute('aria-expanded', 'true')
    await user.click(within(tabla).getByRole('button', { name: 'Ordenar por deuda' }))
    expect(within(tabla).getByRole('button', { name: 'Ordenar por deuda, de menor a mayor' })).toBeInTheDocument()
  })
})

describe('gráfico', () => {
  it('abre en reparto y la evolución dice desde cuándo se sabe', async () => {
    const user = userEvent.setup()
    await abrir()
    const g = screen.getByRole('region', { name: 'Gráfico' })
    expect(within(g).getByTestId('tarta')).toBeInTheDocument()
    await user.click(within(g).getByRole('button', { name: 'Gráfico: Reparto' }))
    await user.click(within(g).getByRole('button', { name: /^Evolución/ }))
    expect(await within(g).findByTestId('linea')).toHaveTextContent('Pendiente')
    expect(texto(g)).toContain('−20,00 €')
    expect(texto(g)).toContain('No se sabe cuánto debías antes del')
    expect(api.patrimonioEvolucion).toHaveBeenCalledWith('A1', 'AUTO', ['d-1', 'd-2', 'd-3'])
  })
})

describe('panel', () => {
  it('enseña los pagos y avisa de lo pagado sin fecha', async () => {
    const user = userEvent.setup()
    const tabla = await abrir()
    await user.click(within(tabla).getByRole('button', { name: /^Coche/ }))
    const p = screen.getByRole('dialog', { name: 'Coche' })
    expect(await within(p).findByText(/desde Diario/)).toBeInTheDocument()
    expect(texto(p)).toContain('5,0 % (50,00 €)')
    expect(texto(p)).toContain('30,00 € ya pagados se apuntaron sin ella')
  })

  it('edita dentro del panel y pregunta al salir sin guardar', async () => {
    const user = userEvent.setup()
    const tabla = await abrir()
    await user.click(within(tabla).getByRole('button', { name: /^Coche/ }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const p = screen.getByRole('dialog', { name: 'Editar deuda' })
    fireEvent.change(within(p).getByPlaceholderText('Ej: BBVA'), { target: { value: 'Otro banco' } })
    await user.click(within(p).getByRole('button', { name: 'Volver' }))
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }))
    await user.click(within(p).getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.actualizarDeuda).toHaveBeenCalledWith(1, expect.objectContaining({ acreedor: 'Otro banco' })))
    expect(await screen.findByRole('dialog', { name: 'Coche' })).toBeInTheDocument()
  })

  it('elimina con confirmación y cierra', async () => {
    const user = userEvent.setup()
    const tabla = await abrir()
    await user.click(within(tabla).getByRole('button', { name: /^Coche/ }))
    await user.click(within(screen.getByRole('dialog', { name: 'Coche' })).getByRole('button', { name: 'Eliminar' }))
    const pregunta = (await screen.findByText('Eliminar deuda')).closest('[role="dialog"]') as HTMLElement
    await user.click(within(pregunta).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(api.eliminarDeuda).toHaveBeenCalledWith(1))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Coche' })).toBeNull())
  })
})

it('el interés se pide como total, no como TAE', async () => {
  const tabla = await abrir()
  await userEvent.click(within(tabla).getByRole('button', { name: '+ Añadir deuda' }))
  expect(await screen.findByLabelText('Interés total (%)')).toBeInTheDocument()
})
