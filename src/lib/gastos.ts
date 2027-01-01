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

/**
 * Lo que suma un movimiento a su categoría: positivo si es lo normal en su tipo (un gasto que sale).
 * Sin lo que otros deben de él ni lo que solo es dinero que vuelve.
 */
export const magnitud = (m: Movimiento) =>
  (m.tipoMovimiento === 'INGRESO' ? 1 : -1) * Number(m.propio ?? m.importe ?? 0)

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

/** Lo que entra y lo que sale cada día del mes, con el mismo criterio que el flujo de caja del back. */
export function flujoPorDia(movs: Movimiento[], mes: Mes): { ingresos: number; gastos: number }[] {
  const dias = Array.from({ length: diasDelMes(mes) }, () => ({ ingresos: 0, gastos: 0 }))
  const clave = claveMes(mes)
  for (const m of movs) {
    if (!delMes(m, clave) || (m.tipoMovimiento !== 'INGRESO' && m.tipoMovimiento !== 'GASTO')) continue
    const dia = dias[diaDe(m) - 1]
    const campo = m.tipoMovimiento === 'INGRESO' ? 'ingresos' : 'gastos'
    dia[campo] = centimos(dia[campo] + magnitud(m))
  }
  return dias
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

// ── Ritmo de gasto: lo que llevas ahora frente a otra época ──

export type Comparacion = 'semana' | 'mes' | 'mesAnioPasado' | 'media' | 'anio'

export interface Ritmo {
  /** Gasto acumulado al final de cada tramo; null = aún no ha llegado. */
  actual: (number | null)[]
  /** Lo mismo en la otra época, entera. */
  anterior: number[]
  /** Lo que llevas, y lo que llevabas entonces a estas alturas. */
  llevas: number
  /** null = entonces aún no se apuntaba nada: no hay con qué comparar. */
  llevabas: number | null
  /** El mes con el que se compara, si es uno concreto. */
  otroMes?: Mes
  /** Último día que cuenta en el otro mes: el 31 no existe en todos. */
  hastaDia: number
}

/** yyyy-mm-dd del día que cae `n` días después. */
function masDias(d: Date, n: number): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  return `${claveMes(mesDe(x))}-${p2(x.getDate())}`
}

function acumular(tramos: number[]): number[] {
  let suma = 0
  return tramos.map((n) => centimos((suma += n)))
}

export function ritmoDeGasto(movs: Movimiento[], con: Comparacion, hoy = new Date()): Ritmo {
  const mes = mesDe(hoy)
  const dia = hoy.getDate()
  const gastos = movs.filter((m) => m.tipoMovimiento === 'GASTO' && m.fechaTransaccion)
  const desde = movs.reduce((min, m) => (m.fechaTransaccion && m.fechaTransaccion < min ? m.fechaTransaccion : min), '9999')
  const armar = (ahora: number[], antes: number[], pos: number, posAntes: number, inicio: string, mas?: Partial<Ritmo>): Ritmo => ({
    // Lo que falta no se dibuja: aún no ha pasado.
    actual: ahora.map((v, i) => (i <= pos ? v : null)),
    anterior: antes,
    llevas: ahora[pos],
    llevabas: inicio < desde ? null : antes[posAntes],
    hastaDia: posAntes + 1,
    ...mas,
  })

  if (con === 'semana') {
    const pos = (hoy.getDay() + 6) % 7
    const semana = (primero: number) =>
      acumular(Array.from({ length: 7 }, (_, i) => {
        const fecha = masDias(hoy, primero + i)
        return gastos.reduce((a, m) => a + (m.fechaTransaccion === fecha ? magnitud(m) : 0), 0)
      }))
    // Basta con que se apuntara algo antes de que acabara esa semana.
    return armar(semana(-pos), semana(-pos - 7), pos, pos, masDias(hoy, -pos - 1))
  }

  if (con === 'anio') {
    const porMes = (anio: number) =>
      acumular(Array.from({ length: 12 }, (_, i) =>
        gastos.reduce((a, m) => a + (m.fechaTransaccion.startsWith(claveMes({ anio, mes: i + 1 })) ? magnitud(m) : 0), 0)))
    const antes = porMes(mes.anio - 1)
    const igualDia = `${mes.anio - 1}-${p2(mes.mes)}-${p2(dia)}`
    const aEstasAlturas = centimos(
      gastos.reduce((a, m) => a + (m.fechaTransaccion >= `${mes.anio - 1}` && m.fechaTransaccion <= igualDia ? magnitud(m) : 0), 0),
    )
    const r = armar(porMes(mes.anio), antes, mes.mes - 1, mes.mes - 1, igualDia)
    return { ...r, llevabas: r.llevabas === null ? null : aEstasAlturas }
  }

  const ahora = gastoAcumulado(gastos, mes)
  if (con === 'media') {
    // Como en `mediaMensual`: no cuentan los meses anteriores al primer apunte.
    const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(mes, -1 - i))
      .filter((m) => claveMes(m) >= desde.slice(0, 7))
      .map((m) => gastoAcumulado(gastos, m))
    const antes = ahora.map((_, i) =>
      meses.length ? centimos(meses.reduce((a, m) => a + m[Math.min(i, m.length - 1)], 0) / meses.length) : 0)
    return { ...armar(ahora, antes, dia - 1, dia - 1, '9999'), llevabas: meses.length ? antes[dia - 1] : null }
  }

  const otroMes = con === 'mes' ? sumarMeses(mes, -1) : { anio: mes.anio - 1, mes: mes.mes }
  const antes = gastoAcumulado(gastos, otroMes)
  const posAntes = Math.min(dia, antes.length) - 1
  return armar(ahora, antes, dia - 1, posAntes, `${claveMes(otroMes)}-${p2(posAntes + 1)}`, { otroMes })
}
