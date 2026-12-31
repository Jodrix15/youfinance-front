import type { GastoRecurrenteResponse, RecurrentePrecioResponse, TipoPago } from '@/types/api'

export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const p2 = (n: number) => String(n).padStart(2, '0')
/** 'YYYY-MM'. Aquí los meses van de 0 a 11, como en Date. */
export const claveMes = (anio: number, mes: number) => `${anio}-${p2(mes + 1)}`
/** '2026-11-14' → '14 nov 2026'. */
export const fechaCorta = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MESES_CORTOS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

/** El día de `alta` dentro de ese mes, recortado si el mes es más corto. */
function diaEnMes(alta: string | null, anio: number, mes: number): number {
  const dia = alta ? Number(alta.slice(8, 10)) : 1
  return Math.min(dia, new Date(anio, mes + 1, 0).getDate())
}

/** Fecha del cobro de ese mes, según el día del primer pago. */
export const fechaCobro = (rec: GastoRecurrenteResponse, anio: number, mes: number) =>
  `${claveMes(anio, mes)}-${p2(diaEnMes(rec.fechaPrimerPago, anio, mes))}`

/** Historial de precios, del más antiguo al más reciente. */
export const historialOrdenado = (rec: GastoRecurrenteResponse): RecurrentePrecioResponse[] =>
  [...rec.historial].sort(
    (a, b) => a.fechaVariacionImporte.localeCompare(b.fechaVariacionImporte) || a.id - b.id,
  )

/** Importe apuntado por mes ('YYYY-MM' → importe). Si un mes tuviera varios, gana el más reciente. */
export function importesPorMes(rec: GastoRecurrenteResponse): Map<string, number> {
  return new Map(
    historialOrdenado(rec).map((h) => [h.fechaVariacionImporte.slice(0, 7), Number(h.importe || 0)]),
  )
}

/** Precio con el que se dio de alta: el primero del historial. */
export function precioInicial(rec: GastoRecurrenteResponse): number | null {
  const primero = historialOrdenado(rec)[0]
  return primero ? Number(primero.importe) : rec.importeActual
}

function precioEnFecha(rec: GastoRecurrenteResponse, fecha: string): number {
  const h = historialOrdenado(rec)
  const elegido = h.filter((p) => p.fechaVariacionImporte <= fecha).pop() ?? h[0]
  return Number(elegido?.importe ?? rec.importeActual ?? 0)
}

export interface Cobro {
  rec: GastoRecurrenteResponse
  dia: number
  fecha: string
  /** null = variable sin importe apuntado ese mes. No se inventa a partir del anterior. */
  importe: number | null
}

/**
 * Lo que toca pagar de un recurrente en un mes, o null si no toca. Mismo
 * criterio que `GastoRecurrenteEntity.getImporteCobradoEnMes` del back: mira
 * todos los tramos de alta y baja, así que algo dado de baja sigue contando en
 * los meses en que se pagó. No dice si está pagado: ese dato no existe.
 */
export function cobroEnMes(rec: GastoRecurrenteResponse, anio: number, mes: number): Cobro | null {
  const clave = claveMes(anio, mes)
  const tramos = [...rec.periodos].sort(
    (a, b) => a.fechaInicio.localeCompare(b.fechaInicio) || a.id - b.id,
  )
  for (const t of tramos) {
    if (clave < t.fechaInicio.slice(0, 7)) continue
    if (rec.frecuencia === 'ANUAL' && mes + 1 !== Number(t.fechaInicio.slice(5, 7))) continue
    const dia = diaEnMes(t.fechaInicio, anio, mes)
    const fecha = `${clave}-${p2(dia)}`
    if (rec.tipoImporte === 'VARIABLE') {
      if (t.fechaFin && clave > t.fechaFin.slice(0, 7)) continue
      const importe = importesPorMes(rec).get(clave) ?? null
      // Dado de baja antes del cobro y sin importe: no hay nada pendiente de apuntar.
      if (importe === null && t.fechaFin && fecha > t.fechaFin) continue
      return { rec, dia, fecha, importe }
    }
    if (t.fechaFin && fecha > t.fechaFin) continue
    return { rec, dia, fecha, importe: precioEnFecha(rec, fecha) }
  }
  return null
}

/** Todos los cobros de un mes, por día. */
export function cobrosDelMes(
  recs: GastoRecurrenteResponse[],
  anio: number,
  mes: number,
  tipo?: TipoPago,
): Cobro[] {
  return recs
    .filter((r) => !tipo || r.tipoPago === tipo)
    .map((r) => cobroEnMes(r, anio, mes))
    .filter((c): c is Cobro => c !== null)
    .sort((a, b) => a.dia - b.dia || a.rec.nombre.localeCompare(b.rec.nombre))
}

export const sumaCobros = (cobros: Cobro[]) => cobros.reduce((a, c) => a + (c.importe ?? 0), 0)
export const esAnual = (c: Cobro) => c.rec.frecuencia === 'ANUAL'
