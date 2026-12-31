import { hoyISO } from '@/lib/fecha'
import type {
  GastoRecurrenteResponse,
  RecurrentePagoResponse,
  RecurrentePrecioResponse,
  TipoPago,
} from '@/types/api'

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

export const pagoDelMes = (rec: GastoRecurrenteResponse, clave: string): RecurrentePagoResponse | null =>
  rec.pagos?.find((p) => p.mes === clave) ?? null

/** '2026-11' → 'noviembre 2026'. */
export const mesLargo = (clave: string) => `${MESES_LARGOS[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`

/**
 * Cómo ha ido cambiando el importe. En los variables, lo pagado sustituye a lo
 * apuntado ese mes; en los fijos son los cambios de precio.
 */
export function evolucion(rec: GastoRecurrenteResponse): { fecha: string; importe: number }[] {
  const precios = historialOrdenado(rec).map((h) => ({ fecha: h.fechaVariacionImporte, importe: Number(h.importe || 0) }))
  if (rec.tipoImporte !== 'VARIABLE') return precios
  return [
    ...precios.filter((h) => !pagoDelMes(rec, h.fecha.slice(0, 7))),
    ...(rec.pagos ?? []).map((p) => ({
      fecha: fechaCobro(rec, Number(p.mes.slice(0, 4)), Number(p.mes.slice(5, 7)) - 1),
      importe: Number(p.importe),
    })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/** Importe apuntado por mes ('YYYY-MM' → importe). Si un mes tuviera varios, gana el más reciente. */
export function importesPorMes(rec: GastoRecurrenteResponse): Map<string, number> {
  return new Map(evolucion(rec).map((h) => [h.fecha.slice(0, 7), h.importe]))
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
  /** El movimiento que lo paga, si está enlazado. */
  pago: RecurrentePagoResponse | null
  estado: EstadoCobro
}

/** SIN_ENLAZAR: ya ha pasado y no consta su movimiento. No quiere decir que no se pagara. */
export type EstadoCobro = 'PAGADO' | 'PENDIENTE' | 'SIN_ENLAZAR'

export const ESTADO_LABEL: Record<EstadoCobro, string> = {
  PAGADO: 'Pagado',
  PENDIENTE: 'Pendiente',
  SIN_ENLAZAR: 'Sin enlazar',
}

/**
 * Lo que toca pagar de un recurrente en un mes, o null si no toca. Mismo
 * criterio que `GastoRecurrenteEntity.getImporteCobradoEnMes` del back: si está
 * pagado cuenta lo pagado, y si no, lo que toca según sus altas y bajas, así
 * que algo dado de baja sigue contando en los meses en que se pagó.
 */
export function cobroEnMes(rec: GastoRecurrenteResponse, anio: number, mes: number): Cobro | null {
  const clave = claveMes(anio, mes)
  const pago = pagoDelMes(rec, clave)
  const previsto = cobroPrevisto(rec, anio, mes)
  if (pago) {
    // El día es el previsto: la fecha del movimiento puede caer en otro mes.
    const fecha = previsto?.fecha ?? fechaCobro(rec, anio, mes)
    return { rec, dia: Number(fecha.slice(8)), fecha, importe: Number(pago.importe), pago, estado: 'PAGADO' }
  }
  return previsto && { ...previsto, pago, estado: previsto.fecha < hoyISO() ? 'SIN_ENLAZAR' : 'PENDIENTE' }
}

function cobroPrevisto(
  rec: GastoRecurrenteResponse,
  anio: number,
  mes: number,
): Omit<Cobro, 'pago' | 'estado'> | null {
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

/** Los últimos cobros hasta el mes en curso, del más reciente al más antiguo. */
export function ultimosCobros(rec: GastoRecurrenteResponse, cuantos: number): Cobro[] {
  const primero = [...rec.periodos.map((p) => p.fechaInicio.slice(0, 7)), ...(rec.pagos ?? []).map((p) => p.mes)].sort()[0]
  const cobros: Cobro[] = []
  if (!primero) return cobros
  const hoy = hoyISO()
  let anio = Number(hoy.slice(0, 4))
  let mes = Number(hoy.slice(5, 7)) - 1
  while (cobros.length < cuantos && claveMes(anio, mes) >= primero) {
    const c = cobroEnMes(rec, anio, mes)
    if (c) cobros.push(c)
    if (mes === 0) anio--
    mes = (mes + 11) % 12
  }
  return cobros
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
export const pagados = (cobros: Cobro[]) => cobros.filter((c) => c.pago)
export const esAnual = (c: Cobro) => c.rec.frecuencia === 'ANUAL'
