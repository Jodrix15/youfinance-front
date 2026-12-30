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
