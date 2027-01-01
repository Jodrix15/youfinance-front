import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'react-hot-toast'
import { WIDGETS, colocarAlFinal, defaultLayout, defaultVisible } from '@/components/widgets/registry'
import { userApi } from '@/lib/finance'
import { renderApp } from '@/test/render'
import Dashboard from './Dashboard'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: { getDashboard: vi.fn(), updateDashboard: vi.fn() },
  huchasApi: {},
  financeApi: {},
}))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { username: 'demo' } }) }))
// Apilados, como en el móvil: aquí nada mide nada y la rejilla no se pinta.
vi.mock('@/hooks/useMediaQuery', () => ({ useIsMobile: () => true, useMediaQuery: () => true }))
// De cada widget solo interesa su caja.
vi.mock('@/components/widgets/registry', async (original) => {
  const real = await original<typeof import('@/components/widgets/registry')>()
  const { default: WidgetFrame } = await import('@/components/widgets/WidgetFrame')
  real.WIDGETS.forEach((w) => { w.component = () => <WidgetFrame>{null}</WidgetFrame> })
  return real
})
const api = vi.mocked(userApi) as unknown as Record<string, ReturnType<typeof vi.fn>>

const aLaVista = () => [...document.querySelectorAll('[id^="widget-"]')].map((e) => e.id.slice(7))
const montar = () => renderApp(<><Dashboard /><Toaster /></>)

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset().mockResolvedValue(null))
})

it('respeta los widgets guardados, en su orden, y se salta los que ya no existen', async () => {
  const sitio = (i: string, x: number, y: number) => ({ i, x, y, w: 6, h: 8 })
  api.getDashboard.mockResolvedValue({
    visible: ['deudas', 'cuentas', 'inversiones', 'recurrentes'],
    layout: [sitio('deudas', 0, 8), sitio('cuentas', 6, 0), sitio('inversiones', 0, 16), sitio('recurrentes', 0, 0), sitio('huchas', 0, 0)],
  })
  montar()
  await waitFor(() => expect(aLaVista()).toEqual(['recurrentes', 'cuentas', 'deudas']))
})

it('ocultar un widget se puede deshacer', async () => {
  const user = userEvent.setup()
  montar()
  await user.click(screen.getByRole('button', { name: 'Opciones de Deudas activas' }))
  await user.click(screen.getByRole('button', { name: 'Ocultar widget' }))
  expect(aLaVista()).not.toContain('deudas')
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(aLaVista()).toEqual(defaultVisible())
})

it('en «Personalizar» se encienden y se vuelve a la colocación recomendada', async () => {
  const user = userEvent.setup()
  montar()
  await user.click(screen.getByRole('button', { name: 'Personalizar' }))
  const panel = within(screen.getByRole('dialog'))
  expect(panel.getAllByRole('switch')).toHaveLength(WIDGETS.length)
  await user.click(panel.getByRole('switch', { name: 'Huchas' }))
  expect(aLaVista().at(-1)).toBe('huchas')
  await user.click(panel.getByRole('button', { name: 'Usar la colocación recomendada' }))
  expect(aLaVista()).toEqual(defaultVisible())
})

it('un widget nuevo va al final, o al lado del último si cabe', () => {
  // En la recomendada, el último es de media pantalla y tiene sitio a la derecha.
  const ultimo = defaultLayout().at(-1)!
  const primero = colocarAlFinal(defaultLayout(), 'huchas')
  expect(primero).toMatchObject({ x: 6, y: ultimo.y })
  expect(colocarAlFinal([...defaultLayout(), primero], 'cartera')).toMatchObject({ x: 0, y: primero.y + primero.h })
})

it('el resumen mide siempre lo mismo, aunque se guardara con otro alto', () => {
  expect(defaultLayout().find((l) => l.i === 'metrics')).toMatchObject({ w: 12, h: 3 })
  expect(WIDGETS.find((w) => w.id === 'metrics')!.altoFijo).toBe(true)
})
