import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { ConfirmProvider } from '@/components/ui/ConfirmProvider'
import { huchasApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import type { Hucha } from '@/types/api'
import Cuentas from './Cuentas'
import HuchaFicha from './HuchaFicha'
import Huchas from './Huchas'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    deudas: async () => [],
    patrimonio: async () => ({
      grupos: [{ clave: 'CORRIENTE', id: null, titulo: 'Cuentas corrientes', deDeudas: false }],
      elementos: [{
        clave: 'c-1', id: 1, clase: 'CORRIENTE', nombre: 'Diario', grupo: 'CORRIENTE', plataforma: null, tipoDeuda: null,
        acreedor: null, valor: 900, actualizado: null, oculta: false, excluida: false, cerradaEl: null,
      }],
    }),
    patrimonioEvolucion: async () => ({ fechas: [], total: [], cuentas: [], grupos: [], elementos: [], faltan: [], completoDesde: null }),
  },
  huchasApi: {
    resumen: vi.fn(), actividad: vi.fn(), crear: vi.fn(), ordenar: vi.fn(), asignar: vi.fn(), archivar: vi.fn(),
    borrarMovimiento: vi.fn(), usarCuenta: vi.fn(),
  },
}))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
vi.mock('react-chartjs-2', () => ({
  Line: ({ data }: { data: { datasets: { label: string }[] } }) => <div data-testid="linea">{data.datasets.map((d) => d.label).join('|')}</div>,
  Bar: () => <div data-testid="barras" />,
}))
const api = vi.mocked(huchasApi)

const hucha = (id: number, nombre: string, mas: Partial<Hucha> = {}): Hucha => ({
  id, cuentaId: 1, cuentaNombre: 'Diario', nombre, imagen: 'viaje', meta: 1000, fechaMeta: null, aportacionMes: null,
  bajaAlGastar: false, todaLaCuenta: false, archivadaEl: null, guardado: 300, gastado: 50, disponible: 250, avance: 300,
  falta: 700, haceFaltaMes: null, estado: null, mesesDeDiferencia: null, ...mas,
})
const RESUMEN = {
  huchas: [
    hucha(1, 'Viaje'),
    hucha(2, 'Regalos', { meta: null, falta: null, imagen: 'regalo', guardado: 80, gastado: 0, disponible: 80, avance: 80 }),
    hucha(3, 'Coche', { cuentaId: 2, cuentaNombre: 'Ahorro' }),
    hucha(4, 'Vieja', { archivadaEl: '2026-01-02', disponible: 0 }),
  ],
  cuentas: [
    { id: 1, nombre: 'Diario', saldo: 900, enHuchas: 330, libre: 570, paraHuchas: true },
    { id: 2, nombre: 'Ahorro', saldo: 400, enHuchas: 250, libre: 150, paraHuchas: true },
  ],
  previstoMes: 0, apartadoMes: 0, haceFaltaMes: 0,
}

beforeEach(() => {
  vi.clearAllMocks()
  api.resumen.mockResolvedValue(RESUMEN)
  api.asignar.mockResolvedValue()
  api.ordenar.mockResolvedValue()
  api.borrarMovimiento.mockResolvedValue()
  api.crear.mockResolvedValue(RESUMEN)
  api.actividad.mockResolvedValue({
    saldoInicial: 0,
    apuntes: [
      { movimientoId: 11, transaccionId: null, fecha: '2026-12-10', importe: 300, descripcion: null, origen: 'ASIGNADO', enPresupuesto: true, otraHucha: null, categoria: null },
      { movimientoId: null, transaccionId: 90, fecha: '2026-12-09', importe: -50, descripcion: 'Hotel', origen: null, enPresupuesto: false, otraHucha: null, categoria: 'Viajes' },
    ],
  })
})

const abrir = (ruta = '/huchas') =>
  renderApp(
    <ConfirmProvider>
      <Routes>
        <Route path="/cuentas" element={<Cuentas />} />
        <Route path="/huchas" element={<Huchas />} />
        <Route path="/huchas/:id" element={<HuchaFicha />} />
      </Routes>
    </ConfirmProvider>,
    ruta,
  )
/** Intl separa el símbolo con un espacio duro. */
const texto = (e: HTMLElement) => (e.textContent ?? '').replace(/\u00a0/g, ' ')
const escribir = (e: HTMLElement, value: string) => fireEvent.change(e, { target: { value } })

describe('lista', () => {
  it('suma lo disponible y aparta las archivadas', async () => {
    const user = userEvent.setup()
    abrir()
    const lista = await screen.findByRole('region', { name: 'Huchas' })
    expect(texto(lista)).toContain('580,00 €')
    expect(texto(lista)).toContain('30 % de 1000,00 €')
    expect(within(lista).queryByText('Vieja')).toBeNull()
    expect(texto(screen.getByRole('region', { name: 'Libre para tus huchas' }))).toContain('720,00 €')
    await user.click(screen.getByRole('button', { name: 'Gestionar' }))
    await user.click(screen.getByRole('button', { name: 'Ver archivadas (1)' }))
    expect(screen.getByRole('region', { name: 'Archivadas' })).toHaveTextContent('Vieja')
  })

  it('se ordena con las flechas y se guarda una vez', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Gestionar' }))
    await user.click(screen.getByRole('button', { name: 'Ordenar huchas' }))
    await user.click(screen.getByRole('button', { name: 'Subir Coche' }))
    await user.click(screen.getByRole('button', { name: 'Listo' }))
    await waitFor(() => expect(api.ordenar.mock.calls.map((c) => c[0])).toEqual([[1, 3, 2]]))
  })
})

describe('asignar dinero', () => {
  it('desde una hucha solo deja ir a su cuenta o a otra de la misma cuenta', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Asignar dinero' }))
    const v = screen.getByRole('dialog', { name: 'Asignar dinero' })
    await user.click(within(v).getByRole('button', { name: /^Desde/ }))
    await user.click(within(v).getByRole('button', { name: /^Viaje/ }))
    await user.click(within(v).getByRole('button', { name: /^A / }))
    expect(within(v).getByRole('button', { name: /^Coche/ })).toBeDisabled()
    expect(within(v).getByRole('button', { name: /^Coche/ })).toHaveTextContent('Está en Ahorro')
    await user.click(within(v).getByRole('button', { name: /^Regalos/ }))
    escribir(within(v).getByLabelText('Importe'), '25.5')
    await user.click(within(v).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.asignar).toHaveBeenCalled())
    expect(api.asignar.mock.calls[0][0]).toMatchObject({ desdeHuchaId: 1, aHuchaId: 2, importe: 25.5, enPresupuesto: true })
  })
})

describe('alta', () => {
  it('crea varias a la vez y no deja repartir más de lo libre', async () => {
    const user = userEvent.setup()
    abrir('/huchas?nueva=2')
    const v = await screen.findByRole('dialog', { name: 'Nueva hucha' })
    await user.click(within(v).getByRole('button', { name: 'Coche' }))
    await user.click(within(v).getByRole('button', { name: 'Otra' }))
    await user.click(within(v).getByRole('button', { name: 'Continuar' }))
    escribir(within(v).getByLabelText('Meta (opcional)'), '2000')
    await user.click(within(v).getByRole('button', { name: 'Continuar' }))
    // La segunda no tiene nombre: se enseña esa.
    expect(within(v).getByRole('alert')).toHaveTextContent('Escribe un nombre.')
    escribir(within(v).getByLabelText('Nombre'), 'Curso')
    await user.click(within(v).getByRole('button', { name: 'Continuar' }))
    const [coche, curso] = within(v).getAllByLabelText('Ya guardado')
    escribir(coche, '100')
    escribir(curso, '60')
    await user.click(within(v).getByRole('button', { name: 'Continuar' }))
    expect(texto(within(v).getByRole('alert'))).toContain('En Ahorro solo hay 150,00 € libres')
    escribir(curso, '50')
    await user.click(within(v).getByRole('button', { name: 'Continuar' }))
    escribir(within(v).getAllByLabelText('Al mes')[0], '75')
    await user.click(within(v).getByRole('button', { name: 'Crear' }))
    expect(await within(v).findByText('Ya están en marcha')).toBeInTheDocument()
    expect(api.crear.mock.calls[0][0]).toEqual([
      { cuentaId: 2, nombre: 'Coche', imagen: 'coche', meta: 2000, fechaMeta: null, aportacionMes: 75, bajaAlGastar: false, guardado: 100, faltaEnElSaldo: false, todaLaCuenta: false },
      { cuentaId: 2, nombre: 'Curso', imagen: 'otra', meta: null, fechaMeta: null, aportacionMes: null, bajaAlGastar: false, guardado: 50, faltaEnElSaldo: false, todaLaCuenta: false },
    ])
    await user.click(within(v).getByRole('button', { name: 'Ver huchas' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('al salir con algo elegido pregunta', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: '+ Nueva hucha' }))
    await user.click(screen.getByRole('button', { name: 'Boda' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'Boda' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('ficha', () => {
  it('elimina un movimiento de la hucha, y un gasto manda a Movimientos', async () => {
    const user = userEvent.setup()
    abrir('/huchas/1')
    const act = await screen.findByRole('region', { name: 'Actividad' })
    await user.click(within(act).getByRole('button', { name: /Hotel/ }))
    const panel = screen.getByRole('dialog', { name: 'Detalle del movimiento' })
    expect(within(panel).getByRole('link', { name: 'Movimientos' })).toHaveAttribute('href', '/movimientos?cuenta=1&q=Hotel')
    expect(within(panel).queryByRole('button', { name: 'Eliminar' })).toBeNull()
    await user.click(within(act).getByRole('button', { name: /Desde lo libre/ }))
    await user.click(within(screen.getByRole('dialog', { name: 'Detalle del movimiento' })).getByRole('button', { name: 'Eliminar' }))
    const pregunta = (await screen.findByText('Eliminar movimiento')).closest('[role="dialog"]') as HTMLElement
    await user.click(within(pregunta).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(api.borrarMovimiento.mock.calls[0]?.[0]).toBe(11))
  })

  it('el gráfico se elige en el desplegable', async () => {
    const user = userEvent.setup()
    abrir('/huchas/1')
    expect(await screen.findByTestId('linea')).toHaveTextContent('Guardado|Meta')
    await user.click(screen.getByRole('button', { name: 'Gráfico: Evolución' }))
    await user.click(screen.getByRole('button', { name: /Aportaciones/ }))
    expect(screen.getByTestId('barras')).toBeInTheDocument()
  })
})

describe('Huchas en Cuentas', () => {
  it('abre la hucha en un panel, deja sacar dinero y no sale de Cuentas', async () => {
    abrir('/cuentas')
    await userEvent.click(await screen.findByRole('button', { name: /Viaje/ }))
    const p = await screen.findByRole('dialog', { name: 'Detalle de la hucha' })
    expect(texto(p)).toContain('250,00 €')
    expect(screen.getByRole('link', { name: 'Diario' })).toBeInTheDocument()
    await userEvent.click(within(p).getByRole('button', { name: 'Sacar' }))
    const v = await screen.findByRole('dialog', { name: 'Asignar dinero' })
    escribir(within(v).getByLabelText('Importe'), '20')
    await userEvent.click(within(v).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.asignar).toHaveBeenCalled())
    expect(api.asignar.mock.calls[0][0]).toMatchObject({ desdeHuchaId: 1, aHuchaId: null, importe: 20 })
  })

  it('enseña un movimiento en el mismo panel y vuelve a la hucha', async () => {
    abrir('/cuentas')
    await userEvent.click(await screen.findByRole('button', { name: /Viaje/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Hotel/ }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Detalle del movimiento' })).getByRole('button', { name: 'Volver' }))
    expect(await screen.findByRole('dialog', { name: 'Detalle de la hucha' })).toBeInTheDocument()
  })

  it('recoge las huchas desde la fila de la cuenta', async () => {
    abrir('/cuentas')
    const boton = await screen.findByRole('button', { name: 'Huchas de Diario' })
    expect(texto(boton)).toContain('2 huchas · 570,00 € libres')
    await userEvent.click(boton)
    expect(screen.queryByRole('button', { name: /Viaje/ })).not.toBeInTheDocument()
  })
})
