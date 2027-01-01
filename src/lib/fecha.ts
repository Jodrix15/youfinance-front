/**
 * Hoy en formato yyyy-mm-dd, con la fecha LOCAL. No se usa toISOString porque da
 * la fecha UTC: entre medianoche y las 2 de la madrugada en España sería ayer.
 */
export function hoyISO(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const diaSemana = new Intl.DateTimeFormat('es-ES', { weekday: 'long' })
const diaMes = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' })
const diaMesAnio = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Cabecera de un día en una lista: «Hoy» + «miércoles, 30 de diciembre», o
 * «Lunes» + «28 de diciembre». El año solo aparece si no es el actual.
 */
export function tituloDia(iso: string, hoy: Date = new Date()): { titulo: string; detalle: string } {
  const [a, m, d] = iso.split('-').map(Number)
  const fecha = new Date(a, m - 1, d)
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  const semana = diaSemana.format(fecha)
  const dia = (a === hoy.getFullYear() ? diaMes : diaMesAnio).format(fecha)
  if (iso === hoyISO(hoy)) return { titulo: 'Hoy', detalle: `${semana}, ${dia}` }
  if (iso === hoyISO(ayer)) return { titulo: 'Ayer', detalle: `${semana}, ${dia}` }
  return { titulo: semana.charAt(0).toUpperCase() + semana.slice(1), detalle: dia }
}

/** Días que faltan para una fecha; negativo si ya ha pasado. */
export function diasHasta(iso: string, hoy: Date = new Date()): number {
  // En UTC: con los cambios de hora un día local no siempre dura 24 horas.
  return Math.round((Date.parse(iso) - Date.parse(hoyISO(hoy))) / 86_400_000)
}

/** «hoy», «mañana», «en 5 días» o «hace 2 días». */
export function dentroDe(iso: string, hoy: Date = new Date()): string {
  const n = diasHasta(iso, hoy)
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n === -1) return 'ayer'
  return n > 0 ? `en ${n} días` : `hace ${-n} días`
}
