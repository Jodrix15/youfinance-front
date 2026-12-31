import { hoyISO } from '@/lib/fecha'
import { plataformaLabel } from '@/components/inversiones/common'
import { tipoDeudaLabel } from '@/lib/tiposDeuda'
import type {
  ClaseElemento,
  ElementoPatrimonio,
  EvolucionPatrimonio,
  GrupoCuentas,
  RangoPatrimonio,
  ValoresPasados,
} from '@/types/api'

export const RANGOS: { value: RangoPatrimonio; label: string; frase: string }[] = [
  { value: 'M1', label: '1 mes', frase: 'en 1 mes' },
  { value: 'M3', label: '3 meses', frase: 'en 3 meses' },
  { value: 'M6', label: '6 meses', frase: 'en 6 meses' },
  { value: 'ANIO', label: 'Este año', frase: 'este año' },
  { value: 'A1', label: '1 año', frase: 'en 1 año' },
  { value: 'TODO', label: 'Todo', frase: 'desde el principio' },
]

const GRUPO_DE_CLASE: Record<ClaseElemento, string> = {
  CORRIENTE: 'Cuentas corrientes',
  INVERSION: 'Inversiones',
  DEUDA: 'Deudas',
}

const COLOR_DE_CLASE: Record<ClaseElemento, string> = {
  CORRIENTE: '#2f81f7',
  INVERSION: '#1d9e75',
  DEUDA: '#c07f12',
}
/** Para los grupos propios, en el orden en que se crearon; a partir del tercero, gris. */
const COLORES_PROPIOS = ['#8b7ec8', '#d85a30']
const GRIS = '#6e7681'

export const nombreElemento = (e: ElementoPatrimonio) => e.nombre ?? 'Posiciones sin cuenta'

export function detalleElemento(e: ElementoPatrimonio): string {
  if (e.clase === 'CORRIENTE') return 'Cuenta corriente'
  if (e.clase === 'DEUDA') return [tipoDeudaLabel(e.tipoDeuda), e.acreedor].filter(Boolean).join(' · ')
  return e.id == null ? 'Inversión' : (plataformaLabel(e.plataforma) ?? 'Inversión')
}

export interface Grupo extends GrupoCuentas {
  titulo: string
  color: string
}

/** Con nombre y color. Las deudas, y los grupos propios de deudas, van al final. */
export function ordenarGrupos(grupos: GrupoCuentas[]): Grupo[] {
  const propios = grupos.filter((g) => g.id != null)
  return grupos
    .map((g) => ({
      ...g,
      titulo: g.nombre ?? GRUPO_DE_CLASE[g.clave as ClaseElemento],
      color: g.id == null ? COLOR_DE_CLASE[g.clave as ClaseElemento] : (COLORES_PROPIOS[propios.indexOf(g)] ?? GRIS),
    }))
    .sort((a, b) => Number(a.deDeudas) - Number(b.deDeudas))
}

export interface Cambio {
  importe: number
  /** null si se partía de cero. */
  pct: number | null
  /** «en 1 mes», o «desde el 12 dic» si no hay datos de todo el periodo. */
  frase: string
}

const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const cortaConAnio = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return (a === new Date().getFullYear() ? corta : cortaConAnio).format(new Date(a, m - 1, d))
}

/** De la primera fecha con dato a hoy. null si solo se sabe el valor de hoy. */
export function cambio(ev: EvolucionPatrimonio | undefined, valores: ValoresPasados | undefined, frase: string): Cambio | null {
  if (!ev || !valores) return null
  const i = valores.findIndex((v) => v != null)
  const ultimo = valores.length - 1
  if (i < 0 || i === ultimo || valores[ultimo] == null) return null
  const antes = Number(valores[i])
  const importe = Math.round((Number(valores[ultimo]) - antes) * 100) / 100
  return {
    importe,
    pct: antes > 0 ? (importe / antes) * 100 : null,
    frase: ev.fechas[i] <= ev.inicioPedido ? frase : `desde el ${fechaCorta(ev.fechas[i])}`,
  }
}

const DIA = 86_400_000
export function hace(iso: string | null, hoy = hoyISO()): string {
  if (!iso) return 'sin movimientos'
  const dias = Math.round((Date.parse(hoy) - Date.parse(iso)) / DIA)
  if (dias <= 0) return 'hoy'
  if (dias === 1) return 'ayer'
  return dias < 31 ? `hace ${dias} días` : `el ${fechaCorta(iso)}`
}

/** «Broker», «Broker y Coche», «Broker, Coche y 2 más». */
export function enumerar(nombres: string[]): string {
  const l = nombres.map((n) => n || 'las posiciones sin cuenta')
  if (l.length <= 1) return l[0] ?? ''
  if (l.length <= 3) return `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`
  return `${l.slice(0, 2).join(', ')} y ${l.length - 2} más`
}
