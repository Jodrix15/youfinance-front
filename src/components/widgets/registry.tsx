import type { ComponentType } from 'react'
import type { Layout } from 'react-grid-layout'
import MetricsWidget from './MetricsWidget'
import PatrimonioWidget from './PatrimonioWidget'
import DeudasWidget from './DeudasWidget'
import CuentasWidget from './CuentasWidget'
import RecurrentesWidget from './RecurrentesWidget'
import GastosFijosWidget from './GastosFijosWidget'
import PatrimonioEvolucionWidget from './PatrimonioEvolucionWidget'
import GastosCategoriaWidget from './GastosCategoriaWidget'
import TopMesesGastoWidget from './TopMesesGastoWidget'
import FlujoCajaWidget from './FlujoCajaWidget'
import IngresosFamiliaWidget from './IngresosFamiliaWidget'
import RitmoGastoWidget from './RitmoGastoWidget'
import PresupuestoWidget from './PresupuestoWidget'
import UltimosMovimientosWidget from './UltimosMovimientosWidget'
import InversionesWidget from './InversionesWidget'
import HuchasWidget from './HuchasWidget'

export interface WidgetDef {
  /** Con él se guarda su sitio: no se cambia. El nombre y la descripción, en `widgets` y `widgetsInfo` de i18n. */
  id: string
  component: ComponentType
  /** Sección de la que salen sus datos: clave de `nav` en i18n, que es también su ruta. */
  seccion: string
  w: number
  h: number
  minW: number
  minH: number
  /** Siempre mide `h` de alto: su contenido no cambia. Manda sobre lo guardado. */
  altoFijo?: boolean
  /** Su sitio en la colocación recomendada. Sin él, está oculto de inicio. */
  sitio?: [x: number, y: number]
  nuevo?: boolean
}

/** En el orden de «Personalizar». Rejilla de 12 columnas; cada fila son 44 px. */
export const WIDGETS: WidgetDef[] = [
  { id: 'metrics', component: MetricsWidget, seccion: 'cuentas', w: 12, h: 3, minW: 6, minH: 3, altoFijo: true, sitio: [0, 0] },
  { id: 'patrimonio-evolucion', component: PatrimonioEvolucionWidget, seccion: 'cuentas', w: 8, h: 8, minW: 4, minH: 6, sitio: [0, 3] },
  { id: 'patrimonio', component: PatrimonioWidget, seccion: 'cuentas', w: 4, h: 8, minW: 3, minH: 7, sitio: [8, 3] },
  { id: 'flujo-caja', component: FlujoCajaWidget, seccion: 'movimientos', w: 8, h: 9, minW: 5, minH: 7, sitio: [0, 11] },
  { id: 'gastos-fijos', component: GastosFijosWidget, seccion: 'recurrentes', w: 4, h: 9, minW: 3, minH: 6, sitio: [8, 11] },
  { id: 'gastos-categoria', component: GastosCategoriaWidget, seccion: 'movimientos', w: 3, h: 8, minW: 3, minH: 7, sitio: [0, 20] },
  { id: 'recurrentes', component: RecurrentesWidget, seccion: 'recurrentes', w: 6, h: 8, minW: 3, minH: 6, sitio: [3, 20] },
  { id: 'deudas', component: DeudasWidget, seccion: 'deudas', w: 3, h: 8, minW: 3, minH: 5, sitio: [9, 20] },
  { id: 'ingresos-familia', component: IngresosFamiliaWidget, seccion: 'ingresos', w: 6, h: 7, minW: 3, minH: 6, sitio: [0, 28] },
  { id: 'cuentas', component: CuentasWidget, seccion: 'cuentas', w: 6, h: 7, minW: 3, minH: 5 },
  { id: 'top-meses-gasto', component: TopMesesGastoWidget, seccion: 'movimientos', w: 6, h: 9, minW: 3, minH: 7 },
  { id: 'ritmo-gasto', component: RitmoGastoWidget, seccion: 'movimientos', w: 6, h: 8, minW: 4, minH: 6 },
  { id: 'presupuesto', component: PresupuestoWidget, seccion: 'presupuestos', w: 6, h: 11, minW: 4, minH: 6, nuevo: true },
  { id: 'ultimos-movimientos', component: UltimosMovimientosWidget, seccion: 'movimientos', w: 6, h: 8, minW: 3, minH: 5, nuevo: true },
  // No es «inversiones»: ese id lo llevó un widget que ya no existe y puede seguir guardado.
  { id: 'cartera', component: InversionesWidget, seccion: 'inversiones', w: 6, h: 8, minW: 3, minH: 5, nuevo: true },
  { id: 'huchas', component: HuchasWidget, seccion: 'huchas', w: 6, h: 8, minW: 3, minH: 5, nuevo: true },
]

export const WIDGET_MAP: Record<string, WidgetDef> = Object.fromEntries(WIDGETS.map((w) => [w.id, w]))

const deInicio = WIDGETS.filter((w) => w.sitio)

/** Colocación recomendada: la de un usuario nuevo y la del botón de «Personalizar». */
export const defaultLayout = (): Layout[] =>
  deInicio.map(({ id, sitio, w, h }) => ({ i: id, x: sitio![0], y: sitio![1], w, h }))

export const defaultVisible = (): string[] => deInicio.map((w) => w.id)

/** Dónde va un widget que se añade: al final, o al lado del último si los dos son de media pantalla. */
export function colocarAlFinal(layout: Layout[], id: string): Layout {
  const { w, h } = WIDGET_MAP[id]
  const fin = layout.reduce((m, l) => Math.max(m, l.y + l.h), 0)
  const ultimos = layout.filter((l) => l.y + l.h === fin)
  const alLado = w === 6 && ultimos.length === 1 && ultimos[0].w === 6 && ultimos[0].x === 0
  return { i: id, x: alLado ? 6 : 0, y: alLado ? ultimos[0].y : fin, w, h }
}
