import { PALETTE } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import { tipoDeudaLabel } from '@/lib/tiposDeuda'
import type { DeudaResponse, TipoDeuda } from '@/types/api'

/** Trazos de 16 × 16. */
export const ICONO_TIPO: Record<TipoDeuda, string> = {
  HIPOTECA: 'M2 7.5L8 2.5l6 5M3.5 6.5v7h9v-7M6.5 13.5v-4h3v4',
  PRESTAMO_PERSONAL: 'M2 4.5h12v8H2zM8 6.8a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4',
  COCHE: 'M2 11.5v-3l1.5-.8L5 4.5h6l1.5 3.2 1.5.8v3zM4.5 11.5v1.5M11.5 11.5v1.5M3.5 7.7h9',
  ESTUDIOS: 'M1.5 6L8 3l6.5 3L8 9zM4 7.5v3.5c2 1.7 6 1.7 8 0V7.5M14.5 6v4',
  TARJETA: 'M2 4h12v8.5H2zM2 7h12M4 10h3',
  FAMILIAR:
    'M6 7.5a2.3 2.3 0 1 0 0-4.6a2.3 2.3 0 0 0 0 4.6M2 13c0-2.5 1.7-4 4-4s4 1.5 4 4M11 7.5a1.9 1.9 0 1 0-.5-3.7M11.5 9.2c1.6.3 2.5 1.6 2.5 3.8',
  OTRO: 'M4 2h5l3 3v9H4zM9 2v3h3M6 8h4M6 10.5h4',
}

/** Una deuda con lo que se calcula de ella para pintarla. */
export interface Deuda extends DeudaResponse {
  color: string
  pendiente: number
  pagado: number
  total: number
  /** Parte pagada, de 0 a 100. */
  avance: number
  /** Cuota al mes, aunque se pague una vez al año; 0 si no tiene. */
  alMes: number
}

/** Cada deuda lleva siempre el mismo color: depende de su orden, no de lo que se enseñe. */
export function preparar(deudas: DeudaResponse[]): Deuda[] {
  return [...deudas]
    .sort((a, b) => a.id - b.id)
    .map((d, i) => {
      const total = Number(d.importeTotal || 0)
      const pagado = Number(d.cantidadPagada || 0)
      const cuota = Number(d.cuota || 0)
      return {
        ...d,
        color: PALETTE[i % PALETTE.length],
        pendiente: Number(d.cantidadPendiente || 0),
        pagado,
        total,
        avance: total > 0 ? Math.min(100, (pagado / total) * 100) : 0,
        alMes: d.frecuencia === 'ANUAL' ? cuota / 12 : cuota,
      }
    })
}

export const sumar = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)

/** Redondeado, pero sin decir 100 % mientras quede algo. */
export const textoAvance = (pct: number) => `${pct < 100 ? Math.min(99, Math.round(pct)) : 100} %`

/** «Coche · Banco». */
export const detalleDeuda = (d: DeudaResponse) => [tipoDeudaLabel(d.tipo), d.acreedor].filter(Boolean).join(' · ')

const conAnio = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
export function fecha(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return conAnio.format(new Date(a, m - 1, d))
}

export const textoCuota = (d: Deuda) =>
  d.alMes > 0 ? `${formatEur(Number(d.cuota))}/${d.frecuencia === 'ANUAL' ? 'año' : 'mes'}` : 'sin cuota'
