import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import Trofeos from '@/pages/Trofeos'
import { financeApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import es from '@/i18n/locales/es'
import ca from '@/i18n/locales/ca'
import en from '@/i18n/locales/en'
import type { EstadoTrofeo, PistaCodigo, PistaTrofeos, Trofeo, TrofeosResponse } from '@/types/api'
import { actual, masCerca } from './comun'
import AvisosPendientes from './AvisosPendientes'

vi.mock('@/lib/finance', () => ({ financeApi: { trofeos: vi.fn(), avisosVistos: vi.fn() } }))
const api = vi.mocked(financeApi)

const trofeo = (codigo: string, objetivo: number | null, estado: EstadoTrofeo, vivo = false): Trofeo => ({
  codigo, objetivo, metal: 'ORO', xp: 200, vivo, estado, fecha: estado === 'SIN_CONSEGUIR' ? null : '2026-11-30',
})
const pista = (codigo: PistaCodigo, actual: number | null, trofeos: Trofeo[], viva = false, mesesFaltan = 0): PistaTrofeos =>
  ({ codigo, actual, trofeos, viva, mesesFaltan })

function datos(avisos: Partial<TrofeosResponse['avisos']> = {}): TrofeosResponse {
  return {
    conseguidos: 4,
    total: 44,
    cierre: '2026-12',
    rango: { nivel: 6, nombre: 'Barón', experienciaTotal: 1300, xpRangoActual: 1250, xpSiguiente: 1650, progreso: 13 },
    mejor: { nivel: 7, nombre: 'Conde', mes: '2026-10' },
    rangos: ['Plebeyo', 'Escudero', 'Mercader', 'Terrateniente', 'Caballero', 'Barón', 'Conde', 'Duque', 'Archiduque', 'Emperador']
      .map((nombre, i) => ({ nivel: i + 1, nombre, xpMinimo: i * 100 })),
    pistas: [
      pista('MOVIMIENTOS', 862, [trofeo('MOVIMIENTOS_500', 500, 'CONSEGUIDO'), trofeo('MOVIMIENTOS_1000', 1000, 'SIN_CONSEGUIR')]),
      pista('TASA_AHORRO', null, [trofeo('TASA_AHORRO_5', 5, 'SIN_CONSEGUIR', true)], true, 3),
      pista('MESES_AHORRANDO', 8, [trofeo('MESES_AHORRANDO_9', 9, 'EN_PAUSA', true), trofeo('MESES_AHORRANDO_12', 12, 'SIN_CONSEGUIR', true)], true),
      pista('COLCHON', 5.99, [trofeo('COLCHON_6', 6, 'EN_RIESGO', true)], true),
      pista('INVERSIONES', 4, [trofeo('INVERSIONES_PRIMERA', null, 'CONSEGUIDO')], true),
    ],
    avisos: { primeraVez: false, trofeos: [], nivelAntes: 6, nivelAhora: 6, ...avisos },
  }
}

function Donde() {
  const { pathname, search } = useLocation()
  return <p data-testid="donde">{pathname + search}</p>
}

beforeEach(() => {
  vi.clearAllMocks()
  api.avisosVistos.mockResolvedValue(undefined)
})

const aviso = () => screen.findByRole('dialog', { name: /:/ }, { timeout: 3000 })

it('los tres idiomas tienen los mismos textos', () => {
  const claves = (o: object, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? claves(v, `${p}${k}.`) : [`${p}${k}`]))
  expect(claves(ca.trofeos)).toEqual(claves(es.trofeos))
  expect(claves(en.trofeos)).toEqual(claves(es.trofeos))
})

it('redondea hacia abajo: no dice que has llegado si falta un poco', () => {
  const p = datos().pistas
  expect(actual(p[3])).toBe(5.9)
  expect(actual({ ...p[1], actual: 19.99 })).toBe(19)
  expect(actual({ ...p[1], actual: -3.2 })).toBe(-4)
  expect(masCerca(p)?.trofeo.codigo).toBe('MESES_AHORRANDO_9')
})

it('enseña las pistas, abre el detalle y dice cuándo queda en pausa', async () => {
  api.trofeos.mockResolvedValue(datos())
  const user = userEvent.setup()
  renderApp(<><Trofeos /><Donde /></>, '/trofeos')
  await user.click(await screen.findByRole('button', { name: '9 de 12 meses ahorrando, en pausa' }))
  const panel = screen.getByRole('dialog', { name: 'Meses ahorrando' })
  expect(within(panel).getByText(/volverá solo cuando llegues otra vez a 9 meses/)).toBeInTheDocument()
  expect(within(panel).getByText('Falta 1 mes')).toBeInTheDocument()
  expect(screen.getByTestId('donde')).toHaveTextContent('/trofeos?trofeo=MESES_AHORRANDO_9')
  expect(screen.getByText('1 en riesgo, 1 en pausa')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Ahorrar el 5 % en 12 meses, sin conseguir' }))
  expect(screen.getByText('Aún no se puede calcular: faltan 3 meses terminados.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '6 meses de colchón, en riesgo' }))
  expect(screen.getByText(/En diciembre quedaste un poco por debajo.*si en enero/)).toBeInTheDocument()
})

it('el panel de rangos recuerda el mejor', async () => {
  api.trofeos.mockResolvedValue(datos())
  renderApp(<Trofeos />, '/trofeos?rangos=1')
  const panel = await screen.findByRole('dialog', { name: 'Tu rango' })
  expect(within(panel).getByText(/Tu mejor rango: Conde/)).toBeInTheDocument()
  expect(within(panel).getByText('Faltan 350 XP para Conde')).toBeInTheDocument()
})

it('por fecha solo salen los conseguidos', async () => {
  api.trofeos.mockResolvedValue(datos())
  renderApp(<Trofeos />, '/trofeos?vista=fecha')
  expect(await screen.findByText('500 movimientos')).toBeInTheDocument()
  expect(screen.queryByText('1.000 movimientos')).not.toBeInTheDocument()
})

it('un trofeo sale con su nombre y se da por visto al cerrar', async () => {
  api.trofeos.mockResolvedValue(datos({ trofeos: ['MOVIMIENTOS_500'] }))
  renderApp(<AvisosPendientes />)
  const v = await aviso()
  expect(within(v).getByRole('heading')).toHaveTextContent('500 movimientos')
  expect(api.avisosVistos).not.toHaveBeenCalled()
  await userEvent.click(within(v).getByRole('button', { name: 'Seguir' }))
  expect(api.avisosVistos.mock.calls[0][0]).toEqual({ trofeos: ['MOVIMIENTOS_500'], nivel: 6 })
  // Aunque el back tarde en enterarse, no se repite.
  await new Promise((r) => setTimeout(r, 900))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('un trofeo que sube de rango es una sola ventana', async () => {
  api.trofeos.mockResolvedValue(datos({ trofeos: ['MOVIMIENTOS_500'], nivelAntes: 5 }))
  renderApp(<AvisosPendientes />)
  const v = await aviso()
  expect(within(v).getByRole('heading')).toHaveTextContent('Ya eres Barón')
  expect(within(v).getByText('500 movimientos')).toBeInTheDocument()
})

it('varios a la vez salen en una general con resumen', async () => {
  api.trofeos.mockResolvedValue(datos({ trofeos: ['MOVIMIENTOS_500', 'INVERSIONES_PRIMERA', 'COLCHON_6'], nivelAntes: 4 }))
  renderApp(<AvisosPendientes />)
  const v = await aviso()
  expect(within(v).getByRole('heading')).toHaveTextContent('3 trofeos y 2 rangos')
  expect(within(v).queryByText('Primera inversión')).not.toBeInTheDocument()
  await userEvent.click(within(v).getByRole('button', { name: 'Ver resumen' }))
  expect(within(v).getByText('Primera inversión')).toBeInTheDocument()
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
})

it('bajar de rango no avisa', async () => {
  api.trofeos.mockResolvedValue(datos({ nivelAntes: 6, nivelAhora: 5 }))
  renderApp(<AvisosPendientes />)
  await waitFor(() => expect(api.trofeos).toHaveBeenCalled())
  await new Promise((r) => setTimeout(r, 900))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('espera a que no haya un formulario abierto', async () => {
  api.trofeos.mockResolvedValue(datos({ trofeos: ['MOVIMIENTOS_500'] }))
  const form = document.createElement('div')
  form.innerHTML = '<aside role="dialog" aria-label="Editar"><form></form></aside>'
  document.body.append(form)
  renderApp(<AvisosPendientes />)
  await new Promise((r) => setTimeout(r, 900))
  expect(screen.queryByText('Trofeo conseguido')).not.toBeInTheDocument()
  form.remove()
  expect(await screen.findByText('Trofeo conseguido', {}, { timeout: 2000 })).toBeInTheDocument()
})
