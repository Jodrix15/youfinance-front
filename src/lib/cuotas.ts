import { claveMes } from '@/lib/recurrentes'
import type { DeudaResponse } from '@/types/api'

// Aquí los meses van de 0 a 11, como en lib/recurrentes.

/** El mes de la cuota anual: el del inicio, o el del vencimiento si no hay. null = no se sabe. */
export function mesCuotaAnual(d: DeudaResponse): number | null {
  const ancla = d.fechaInicio ?? d.fechaVencimiento
  return ancla ? Number(ancla.slice(5, 7)) - 1 : null
}

/**
 * Cuota que toca en un mes, 0 si no toca. Mismo criterio que `importeDeudaEnMes`
 * del back, salvo que una deuda saldada aquí no cuenta nunca.
 */
export function cuotaEnMes(d: DeudaResponse, anio: number, mes: number): number {
  const clave = claveMes(anio, mes)
  if (Number(d.cantidadPendiente || 0) <= 0) return 0
  if (d.fechaInicio && clave < d.fechaInicio.slice(0, 7)) return 0
  if (d.fechaVencimiento && clave > d.fechaVencimiento.slice(0, 7)) return 0
  if (d.frecuencia === 'ANUAL' && mesCuotaAnual(d) !== mes) return 0
  return Number(d.cuota || 0)
}

/** Lo que queda por pagar en cuotas desde ese mes hasta diciembre, sin pasar de lo pendiente. */
export function cuotasHastaFinDeAnio(d: DeudaResponse, anio: number, mes: number): number {
  let suma = 0
  for (let m = mes; m < 12; m++) suma += cuotaEnMes(d, anio, m)
  return Math.min(suma, Number(d.cantidadPendiente || 0))
}

/** La siguiente cuota anual, en los próximos doce meses. `mes` es 'YYYY-MM'. */
export function proximaCuotaAnual<T extends DeudaResponse>(
  deudas: T[],
  anio: number,
  mes: number,
): { deuda: T; mes: string; importe: number } | null {
  for (let n = 0; n < 12; n++) {
    const a = anio + Math.floor((mes + n) / 12)
    const m = (mes + n) % 12
    const deuda = deudas.find((d) => d.frecuencia === 'ANUAL' && cuotaEnMes(d, a, m) > 0)
    if (deuda) return { deuda, mes: claveMes(a, m), importe: cuotaEnMes(deuda, a, m) }
  }
  return null
}
