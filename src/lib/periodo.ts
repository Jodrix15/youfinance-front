import { hoyISO } from './fecha'
import { claveMes, fechaCorta, mayuscula, mesLargo } from './recurrentes'

/** Fechas yyyy-mm-dd, incluidas. Vacía = sin límite por ese lado. */
export interface Periodo {
  desde: string
  hasta: string
}

export const CUALQUIER_FECHA: Periodo = { desde: '', hasta: '' }

/** Mes entero; `mes` puede salirse de 0-11 y pasa al año que toque. */
const mes = (anio: number, m: number): Periodo => ({
  desde: hoyISO(new Date(anio, m, 1)),
  hasta: hoyISO(new Date(anio, m + 1, 0)),
})
const anio = (a: number): Periodo => ({ desde: `${a}-01-01`, hasta: `${a}-12-31` })

export const esteMes = (hoy = new Date()) => mes(hoy.getFullYear(), hoy.getMonth())

export const iguales = (a: Periodo, b: Periodo) => a.desde === b.desde && a.hasta === b.hasta

export function periodosHechos(hoy = new Date()): { nombre: string; periodo: Periodo }[] {
  const a = hoy.getFullYear()
  const ultimos = (dias: number): Periodo => ({
    desde: hoyISO(new Date(a, hoy.getMonth(), hoy.getDate() - dias + 1)),
    hasta: hoyISO(hoy),
  })
  return [
    { nombre: 'Este mes', periodo: esteMes(hoy) },
    { nombre: 'Mes pasado', periodo: mes(a, hoy.getMonth() - 1) },
    { nombre: 'Últimos 7 días', periodo: ultimos(7) },
    { nombre: 'Últimos 30 días', periodo: ultimos(30) },
    { nombre: 'Este año', periodo: anio(a) },
    { nombre: 'Año pasado', periodo: anio(a - 1) },
    { nombre: 'Cualquier fecha', periodo: CUALQUIER_FECHA },
  ]
}

/** Si es un mes o un año entero, dice cuál. */
function entero({ desde, hasta }: Periodo): { anio: number; mes?: number } | undefined {
  if (!desde || !hasta) return undefined
  const [a, m] = desde.split('-').map(Number)
  if (iguales(mes(a, m - 1), { desde, hasta })) return { anio: a, mes: m - 1 }
  return iguales(anio(a), { desde, hasta }) ? { anio: a } : undefined
}

/** El mes (o el año) de antes o de después; undefined si el periodo no es uno entero. */
export function vecino(p: Periodo, paso: 1 | -1): Periodo | undefined {
  const e = entero(p)
  if (!e) return undefined
  return e.mes === undefined ? anio(e.anio + paso) : mes(e.anio, e.mes + paso)
}

export function tituloPeriodo(p: Periodo): string {
  const e = entero(p)
  if (e) return e.mes === undefined ? String(e.anio) : mayuscula(mesLargo(claveMes(e.anio, e.mes)))
  if (!p.desde && !p.hasta) return 'Cualquier fecha'
  if (!p.hasta) return `Desde el ${fechaCorta(p.desde)}`
  if (!p.desde) return `Hasta el ${fechaCorta(p.hasta)}`
  if (p.desde === p.hasta) return fechaCorta(p.desde)
  // El año solo se repite si cambia.
  const inicio = p.desde.slice(0, 4) === p.hasta.slice(0, 4) ? fechaCorta(p.desde).slice(0, -5) : fechaCorta(p.desde)
  return `${inicio} – ${fechaCorta(p.hasta)}`
}
