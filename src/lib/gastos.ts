import type { Movimiento, TipoMovimiento } from '@/types/api'

/** Año y mes, con el mes de 1 a 12. */
export interface Mes {
  anio: number
  mes: number
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** 'YYYY-MM', como empieza la fecha de los movimientos. */
export const claveMes = ({ anio, mes }: Mes) => `${anio}-${p2(mes)}`
export const mesDe = (d: Date): Mes => ({ anio: d.getFullYear(), mes: d.getMonth() + 1 })
export const sumarMeses = ({ anio, mes }: Mes, n: number): Mes => mesDe(new Date(anio, mes - 1 + n, 1))
export const diasDelMes = ({ anio, mes }: Mes) => new Date(anio, mes, 0).getDate()

const diaDe = (m: Movimiento) => Number(m.fechaTransaccion?.slice(8, 10))
const delMes = (m: Movimiento, clave: string) => !!m.fechaTransaccion?.startsWith(clave)

/** Lo que suma un movimiento a su categoría: positivo si es lo normal en su tipo (un gasto que sale). */
export const magnitud = (m: Movimiento) =>
  (m.tipoMovimiento === 'INGRESO' ? 1 : -1) * Number(m.importe || 0)

/** Redondea a céntimos: sumar decimales en coma flotante deja restos. */
const centimos = (n: number) => Math.round(n * 100) / 100

/** Gasto acumulado al final de cada día del mes: la posición 0 es el día 1. */
export function gastoAcumulado(movs: Movimiento[], mes: Mes): number[] {
  const porDia = new Array<number>(diasDelMes(mes)).fill(0)
  const clave = claveMes(mes)
  for (const m of movs) {
    if (m.tipoMovimiento === 'GASTO' && delMes(m, clave)) porDia[diaDe(m) - 1] += magnitud(m)
  }
  let suma = 0
  return porDia.map((d) => centimos((suma += d)))
}

/**
 * Hasta qué día se compara un mes con el anterior. Un mes a medias se compara con
 * los mismos días del anterior; uno terminado, entero con entero.
 * `null` = el mes entero.
 */
export function diaDeCorte(mes: Mes, hoy = new Date()): number | null {
  if (claveMes(mes) !== claveMes(mesDe(hoy))) return null
  return hoy.getDate() === diasDelMes(mes) ? null : hoy.getDate()
}

/** Gasto de cada categoría (por nombre, como lo agrupa el back), hasta el día de corte. */
export function gastoPorCategoria(movs: Movimiento[], mes: Mes, corte: number | null): Map<string, number> {
  const clave = claveMes(mes)
  const total = new Map<string, number>()
  for (const m of movs) {
    if (m.tipoMovimiento !== 'GASTO' || !delMes(m, clave) || (corte !== null && diaDe(m) > corte)) continue
    const nombre = m.categoriaNombre ?? 'Otros'
    total.set(nombre, centimos((total.get(nombre) ?? 0) + magnitud(m)))
  }
  return total
}

/** Total de unos movimientos en cada uno de los últimos `n` meses, del más antiguo al último. */
export function totalesPorMes(movs: Movimiento[], ultimo: Mes, n: number): { mes: Mes; total: number }[] {
  const suma = new Map<string, number>()
  for (const m of movs) {
    const clave = m.fechaTransaccion?.slice(0, 7)
    if (clave) suma.set(clave, (suma.get(clave) ?? 0) + magnitud(m))
  }
  return Array.from({ length: n }, (_, i) => {
    const mes = sumarMeses(ultimo, i - n + 1)
    return { mes, total: centimos(suma.get(claveMes(mes)) ?? 0) }
  })
}

/** El primer mes en el que hay algo apuntado, sea lo que sea. */
export function primerMes(movs: Movimiento[]): string | null {
  let primero: string | null = null
  for (const m of movs) {
    const clave = m.fechaTransaccion?.slice(0, 7)
    if (clave && (!primero || clave < primero)) primero = clave
  }
  return primero
}

/**
 * Media de los meses terminados. No cuentan los anteriores al primer apunte del
 * usuario: no es que no gastara, es que aún no usaba la app.
 */
export function mediaMensual(
  meses: { mes: Mes; total: number }[],
  primero: string | null,
  hoy = new Date(),
): number | null {
  const actual = claveMes(mesDe(hoy))
  const validos = meses.filter(({ mes }) => primero && claveMes(mes) >= primero && claveMes(mes) < actual)
  if (validos.length === 0) return null
  return centimos(validos.reduce((a, m) => a + m.total, 0) / validos.length)
}

/** Texto de lo que mide una categoría según su tipo. */
export const VERBO: Record<TipoMovimiento, string> = {
  GASTO: 'Gastado',
  INGRESO: 'Ingresado',
  INVERSION: 'Invertido',
  TRANSFERENCIA: 'Movido',
}
