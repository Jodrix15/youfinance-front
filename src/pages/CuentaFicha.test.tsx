import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import CuentaFicha from '@/pages/CuentaFicha'
import { ThemeProvider } from '@/context/ThemeContext'
import { financeApi, huchasApi } from '@/lib/finance'
import { renderApp } from '@/test/render'

vi.mock('react-chartjs-2', () => ({ Line: () => <div />, Chart: () => <div /> }))
vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  huchasApi: { resumen: vi.fn(), deCuenta: vi.fn(), actividad: vi.fn() },
  authApi: {},
  userApi: {},
  financeApi: {
    patrimonio: vi.fn(), patrimonioEvolucion: vi.fn(), cuentas: vi.fn(), categorias: vi.fn(), deudas: vi.fn(), inversiones: vi.fn(),
    movimientosPaginados: vi.fn(), actualizarTransaccion: vi.fn(), editarMovimientos: vi.fn(), recurrentes: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)
const huchas = vi.mocked(huchasApi)

const base = {
  cuentaId: 1, cuentaNombre: 'Diario', fechaTransaccion: '2026-05-03', transferenciaId: null,
  cuentaContrapartidaId: null, cuentaContrapartidaNombre: null,
}
const compra = { ...base, id: 7, tipoMovimiento: 'GASTO', importe: -12.5, descripcion: 'Mercado', categoriaId: 3, categoriaNombre: 'Comida' }
const traspaso = {
  ...base, id: 10, tipoMovimiento: 'TRANSFERENCIA', importe: -50, descripcion: 'Aparto', categoriaId: null, categoriaNombre: null,
  transferenciaId: 'x', cuentaContrapartidaId: 2, cuentaContrapartidaNombre: 'Ahorro',
}
const elemento = {
  clave: 'c-1', id: 1, clase: 'CORRIENTE', nombre: 'Diario', grupo: 'CORRIENTE', plataforma: null, tipoDeuda: null,
  acreedor: null, valor: 100, actualizado: null, oculta: false, excluida: false, cerradaEl: null as string | null,
}
const hucha = {
  id: 4, cuentaId: 1, cuentaNombre: 'Diario', nombre: 'Viaje', imagen: 'viaje', meta: null, fechaMeta: null, aportacionMes: null,
  bajaAlGastar: false, todaLaCuenta: false, archivadaEl: null, guardado: 20, gastado: 0, disponible: 20, avance: 20,
  falta: null, haceFaltaMes: null, estado: null, mesesDeDiferencia: null,
}

function conCuenta(mas = {}) {
  api.patrimonio.mockResolvedValue({
    neto: 100, activos: 100, deudas: 0, grupos: [{ clave: 'CORRIENTE', id: null, nombre: null, deDeudas: false }], elementos: [{ ...elemento, ...mas }],
  } as never)
}

beforeEach(() => {
  vi.resetAllMocks()
  conCuenta()
  api.patrimonioEvolucion.mockResolvedValue({
    inicioPedido: '2026-01-01', completoDesde: '2026-01-01', faltan: [], fechas: ['2026-01-01'], total: [100], cuentas: [100],
    inversiones: [0], deudas: [0], grupos: [], elementos: [{ clave: 'c-1', valores: [100] }],
  } as never)
  api.cuentas.mockResolvedValue([
    { id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE', saldo: 100 },
    { id: 2, nombreCuenta: 'Ahorro', tipo: 'CORRIENTE', saldo: 500 },
  ] as never)
  api.categorias.mockResolvedValue([{ id: 3, nombre: 'Comida', tipo: 'GASTO', origenIngreso: null, color: null }] as never)
  api.deudas.mockResolvedValue([])
  api.inversiones.mockResolvedValue([])
  api.recurrentes.mockResolvedValue([])
  api.movimientosPaginados.mockResolvedValue({
    contenido: [compra, traspaso], totalPaginas: 1, totalElementos: 2, ingresos: 0, gastos: 12.5, diferencia: -12.5,
  } as never)
  api.actualizarTransaccion.mockImplementation(async (_c, _id, dto) => ({ ...compra, descripcion: dto.descripcion, cuentaId: dto.cuentaId ?? 1 }) as never)
  api.editarMovimientos.mockResolvedValue(undefined)
  huchas.resumen.mockResolvedValue({
    huchas: [hucha], cuentas: [{ id: 1, nombre: 'Diario', saldo: 100, enHuchas: 20, libre: 80, paraHuchas: true }], previstoMes: 0, apartadoMes: 0, haceFaltaMes: 0,
  } as never)
  huchas.deCuenta.mockResolvedValue([
    { id: 90, huchaId: 4, huchaNombre: 'Viaje', fecha: '2026-05-02', importe: 20, descripcion: null, origen: 'ASIGNADO', desde: null },
  ])
  huchas.actividad.mockResolvedValue({
    saldoInicial: 0,
    apuntes: [{ movimientoId: 90, transaccionId: null, fecha: '2026-05-02', importe: 20, descripcion: null, origen: 'ASIGNADO', enPresupuesto: false, otraHucha: null, categoria: null }],
  })
})

async function abrir() {
  const user = userEvent.setup()
  renderApp(
    <ThemeProvider>
      <Routes><Route path="/cuentas/:id" element={<CuentaFicha />} /></Routes>
    </ThemeProvider>,
    '/cuentas/c-1',
  )
  await screen.findByText('Mercado')
  return user
}
const boton = (name: string | RegExp) => screen.getByRole('button', { name })

describe('movimientos en la ficha de una cuenta', () => {
  it('pide todos los de la cuenta, sin columna ni filtro de cuenta', async () => {
    const user = await abrir()
    expect(api.movimientosPaginados.mock.calls[0][0]).toMatchObject({ page: 0, size: 50, cuentaId: [1], desde: undefined })
    expect(screen.queryByRole('columnheader', { name: /Cuenta/ })).toBeNull()
    await user.click(boton('Filtros'))
    expect(screen.getByRole('tab', { name: 'Tipo' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Cuentas' })).toBeNull()
  })

  it('en una transferencia dice la otra cuenta y deja cambiarla', async () => {
    await abrir()
    const fila = screen.getByText('Aparto').closest('tr')!
    expect(fila).toHaveTextContent('Transf. aAhorro')
  })

  it('edita en el panel, sigue abierto al guardar y se cierra si pasa a otra cuenta', async () => {
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    const panel = () => within(screen.getByRole('dialog', { name: 'Detalle del movimiento' }))
    await user.type(panel().getByLabelText('Descripción'), ' nuevo')
    await user.click(panel().getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.actualizarTransaccion).toHaveBeenCalledWith(1, 7, expect.objectContaining({ descripcion: 'Mercado nuevo' })))
    await waitFor(() => expect(panel().getByRole('button', { name: 'Guardar cambios' })).toBeEnabled())

    await user.click(panel().getByRole('button', { name: 'Cuenta' }))
    await user.click(await screen.findByRole('option', { name: 'Ahorro' }))
    await user.click(panel().getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('lo de las huchas sale aparte, abre su panel en lugar del movimiento y avisa si hay cambios', async () => {
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    await user.type(within(screen.getByRole('dialog')).getByLabelText('Descripción'), '!')
    await user.click(await screen.findByText('A la hucha Viaje'))
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByDisplayValue('Mercado!')).toBeInTheDocument()
    await user.click(screen.getByText('A la hucha Viaje'))
    await user.click(await screen.findByRole('button', { name: 'Descartar' }))
    expect(await screen.findByText('Entra en la hucha')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('Mercado!')).toBeNull()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('con un filtro puesto no enseña lo de las huchas', async () => {
    const user = await abrir()
    await screen.findByText('A la hucha Viaje')
    await user.type(screen.getByLabelText(/^Buscar en/), 'mer')
    await waitFor(() => expect(screen.queryByText('A la hucha Viaje')).toBeNull())
  })

  it('en una cuenta cerrada no se añade ni se importa', async () => {
    conCuenta({ cerradaEl: '2026-06-01' })
    await abrir()
    expect(screen.queryByRole('button', { name: '+ Añadir movimiento' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Importar CSV' })).toBeNull()
    expect(boton('Exportar CSV')).toBeInTheDocument()
  })
})
