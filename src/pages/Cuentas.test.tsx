import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import Cuentas from '@/pages/Cuentas'
import CuentaFicha from '@/pages/CuentaFicha'
import { financeApi } from '@/lib/finance'
import { ThemeProvider } from '@/context/ThemeContext'
import { renderApp } from '@/test/render'
import type { ElementoPatrimonio } from '@/types/api'

// Los gráficos necesitan canvas; aquí basta con saber qué series reciben.
vi.mock('react-chartjs-2', () => ({
  Line: ({ data }: { data: { datasets: { label: string; data: unknown[] }[] } }) => (
    <div data-testid="linea">{data.datasets.map((d) => `${d.label}:${JSON.stringify(d.data)}`).join('|')}</div>
  ),
  Chart: () => <div data-testid="barras" />,
}))
vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  huchasApi: { resumen: async () => ({ huchas: [], cuentas: [] }), deCuenta: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    patrimonio: vi.fn(), patrimonioEvolucion: vi.fn(), cuentas: vi.fn(), deudas: vi.fn(), inversiones: vi.fn(),
    cambiarElemento: vi.fn(), cerrarCuenta: vi.fn(), reabrirCuenta: vi.fn(), corregirValores: vi.fn(),
    valoresPorMes: vi.fn(), cambiosDeuda: vi.fn(), movimientosPaginados: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const el = (clave: string, clase: ElementoPatrimonio['clase'], nombre: string, valor: number, mas = {}): ElementoPatrimonio => ({
  clave, id: Number(clave.slice(2)) || null, clase, nombre, grupo: clase, plataforma: null, tipoDeuda: null,
  acreedor: null, valor, actualizado: null, oculta: false, excluida: false, cerradaEl: null, ...mas,
})
const elementos = [
  el('c-1', 'CORRIENTE', 'Nómina', 1000),
  el('c-2', 'CORRIENTE', 'De mi madre', 500, { excluida: true }),
  el('c-3', 'INVERSION', 'Broker', 300),
  el('d-1', 'DEUDA', 'Coche', 400),
  el('c-4', 'CORRIENTE', 'Hucha', 50, { oculta: true }),
  el('c-5', 'CORRIENTE', 'Antigua', 0, { cerradaEl: '2026-01-02' }),
]

beforeEach(() => {
  vi.clearAllMocks()
  api.patrimonio.mockResolvedValue({
    neto: 950, activos: 1350, deudas: 400, elementos,
    grupos: [
      { clave: 'CORRIENTE', id: null, nombre: null, deDeudas: false },
      { clave: 'INVERSION', id: null, nombre: null, deDeudas: false },
      { clave: 'DEUDA', id: null, nombre: null, deDeudas: true },
    ],
  })
  api.patrimonioEvolucion.mockResolvedValue({
    inicioPedido: '2026-10-01', completoDesde: '2026-10-02', faltan: ['Broker'],
    fechas: ['2026-10-01', '2026-10-02'], total: [null, 950], cuentas: [900, 1050], inversiones: [null, 300], deudas: [400, 400],
    grupos: [], elementos: [{ clave: 'c-1', valores: [900, 1000] }, { clave: 'c-3', valores: [null, 300] }, { clave: 'd-1', valores: [500, 400] }],
  })
  api.cuentas.mockResolvedValue([
    { id: 1, nombreCuenta: 'Nómina', saldo: 1000, cerradaEl: null },
    { id: 5, nombreCuenta: 'Antigua', saldo: 0, cerradaEl: '2026-01-02' },
    { id: 3, nombreCuenta: 'Broker', saldo: 0, tipo: 'INVERSION', cerradaEl: null },
  ] as never)
  api.deudas.mockResolvedValue([])
  api.inversiones.mockResolvedValue([])
  api.cambiosDeuda.mockResolvedValue([])
  api.movimientosPaginados.mockResolvedValue({ contenido: [], totalElementos: 0 } as never)
})

const abrir = (ruta = '/cuentas') =>
  renderApp(
    <ThemeProvider>
      <Routes>
        <Route path="/cuentas" element={<Cuentas />} />
        <Route path="/cuentas/:id" element={<CuentaFicha />} />
      </Routes>
    </ThemeProvider>,
    ruta,
  )
/** Intl separa el símbolo con un espacio duro. */
const texto = (e: HTMLElement) => (e.textContent ?? '').replace(/\u00a0/g, ' ')

describe('Cuentas', () => {
  it('suma lo que cuenta, lo oculto también, y separa ocultas y cerradas', async () => {
    abrir()
    expect(texto(await screen.findByLabelText('Patrimonio neto'))).toContain('950,00 €')
    const corrientes = screen.getByRole('region', { name: 'Cuentas corrientes' })
    expect(texto(corrientes)).toContain('1050,00 €')
    expect(within(corrientes).getByText('De mi madre')).toBeInTheDocument()
    expect(within(corrientes).queryByText('Hucha')).toBeNull()
    expect(screen.getByRole('button', { name: /ocultas y cerradas \(2\)/ })).toBeInTheDocument()
  })

  it('donde no hay dato deja el hueco y lo explica, sin pintar un 0', async () => {
    abrir()
    expect((await screen.findByTestId('linea')).textContent).toContain('Patrimonio neto:[null,950]')
    expect(screen.getByText(/no se sabe cuánto había en Broker/)).toBeInTheDocument()
    expect(texto(screen.getByRole('region', { name: 'Inversiones' }))).toContain('Sin datos anteriores')
  })

  it('en una deuda, bajar sale como algo bueno', async () => {
    abrir()
    await screen.findByTestId('linea')
    const baja = within(screen.getByRole('region', { name: 'Deudas' })).getAllByText(/↘ 100/)[0]
    expect(baja.getAttribute('style')).toContain('--sube')
  })

  it('al filtrar pide solo lo elegido y ajusta las sumas', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }))
    await user.click(screen.getByRole('checkbox', { name: 'Deudas' }))
    await user.click(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(api.patrimonioEvolucion).toHaveBeenLastCalledWith('M1', 'AUTO', ['c-1', 'c-3', 'c-4', 'c-5']))
    expect(texto(screen.getByLabelText('Patrimonio neto'))).toContain('1350,00 €')
    expect(screen.queryByRole('region', { name: 'Deudas' })).toBeNull()
  })

  it('al editar solo envía lo que ha cambiado', async () => {
    const user = userEvent.setup()
    api.cambiarElemento.mockResolvedValue(undefined)
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Editar Nómina' }))
    await user.click(screen.getByRole('switch', { name: 'Ocultar en la lista' }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.cambiarElemento).toHaveBeenCalled())
    const [clave, cambios] = api.cambiarElemento.mock.calls[0]
    expect(clave).toBe('c-1')
    expect(JSON.parse(JSON.stringify(cambios))).toEqual({ oculta: true })
  })

  it('no deja cerrar una cuenta con dinero sin decir a dónde va, y no ofrece las cerradas', async () => {
    const user = userEvent.setup()
    api.cerrarCuenta.mockResolvedValue({} as never)
    abrir('/cuentas/1')
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar la cuenta' }))
    const cerrar = screen.getByRole('button', { name: 'Cerrar la cuenta' })
    expect(cerrar).toBeDisabled()
    await user.click(await screen.findByRole('button', { name: 'Cuenta a la que pasa el saldo' }))
    expect(screen.queryByRole('option', { name: 'Antigua' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'Broker' }))
    await user.click(cerrar)
    await waitFor(() => expect(api.cerrarCuenta).toHaveBeenCalledWith(1, 3))
  })

  it('los meses pasados se guardan solo si se tocan', async () => {
    const user = userEvent.setup()
    api.valoresPorMes.mockResolvedValue([
      { mes: '2026-08', valor: 200, heredado: false },
      { mes: '2026-09', valor: 200, heredado: true },
    ])
    api.corregirValores.mockResolvedValue([])
    abrir('/cuentas/c-3')
    await user.click(await screen.findByRole('button', { name: 'Poner los meses pasados' }))
    const septiembre = await screen.findByLabelText('Septiembre 2026')
    expect(septiembre).toHaveValue(null)
    await user.type(septiembre, '250')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.corregirValores).toHaveBeenCalledWith('c-3', [{ mes: '2026-09', valor: 250 }]))
  })
})
