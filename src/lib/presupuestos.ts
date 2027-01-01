import type { Movimiento } from '@/types/api'

export const pad = (n: number) => String(n).padStart(2, '0')

export const diasEnMes = (anio: number, mes: number) => new Date(anio, mes, 0).getDate()

// Día de la semana (lunes = 0 … domingo = 6) en que cae el día 1 del mes.
export function primerDiaSemana(anio: number, mes: number): number {
  const dow = new Date(anio, mes - 1, 1).getDay() // 0=domingo … 6=sábado
  return (dow + 6) % 7
}

// Semanas naturales (lunes-domingo): la primera y la última pueden ser parciales.
export function semanasEnMes(anio: number, mes: number): number {
  const off = primerDiaSemana(anio, mes)
  return Math.floor((diasEnMes(anio, mes) - 1 + off) / 7) + 1
}

export function semanaDeDia(dia: number, anio: number, mes: number): number {
  const off = primerDiaSemana(anio, mes)
  return Math.floor((dia - 1 + off) / 7) + 1
}

/** Tramo de una semana dentro del mes: día inicial, final y nº de días reales. */
export function tramoSemana(semana: number, anio: number, mes: number) {
  const off = primerDiaSemana(anio, mes)
  const dias = diasEnMes(anio, mes)
  const startDom = (semana - 1) * 7 - off + 1
  const inicio = Math.max(1, startDom)
  const fin = Math.min(dias, startDom + 6)
  return { inicio, fin, dias: Math.max(0, fin - inicio + 1) }
}

/** Fracción del mes que representa una semana (según sus días reales). */
export function fraccionSemana(semana: number, anio: number, mes: number): number {
  return tramoSemana(semana, anio, mes).dias / diasEnMes(anio, mes)
}

export function rangoSemana(semana: number, anio: number, mes: number): string {
  const { inicio, fin } = tramoSemana(semana, anio, mes)
  return `${inicio}–${fin}`
}

export function enSemana(fecha: string, semana: number, anio: number, mes: number): boolean {
  return semanaDeDia(Number(fecha.slice(8, 10)), anio, mes) === semana
}

/** Gasto real de una categoría en el periodo (mes, o semana si se indica). */
export function gastoReal(
  movs: Movimiento[],
  categoriaId: number,
  anio: number,
  mes: number,
  semana: number | null,
): number {
  const prefijo = `${anio}-${pad(mes)}`
  return movs
    .filter(
      (m) =>
        m.tipoMovimiento === 'GASTO' &&
        m.categoriaId === categoriaId &&
        m.fechaTransaccion.startsWith(prefijo) &&
        (semana == null || enSemana(m.fechaTransaccion, semana, anio, mes)),
    )
    .reduce((a, m) => a + Math.abs(Number(m.importe || 0)), 0)
}

/** Gasto real total de una semana, limitado a un conjunto de categorías (o todas si vacío). */
export function gastoSemana(
  movs: Movimiento[],
  categoriaIds: number[],
  anio: number,
  mes: number,
  semana: number,
): number {
  const prefijo = `${anio}-${pad(mes)}`
  return movs
    .filter(
      (m) =>
        m.tipoMovimiento === 'GASTO' &&
        m.fechaTransaccion.startsWith(prefijo) &&
        enSemana(m.fechaTransaccion, semana, anio, mes) &&
        (categoriaIds.length === 0 ||
          (m.categoriaId != null && categoriaIds.includes(m.categoriaId))),
    )
    .reduce((a, m) => a + Math.abs(Number(m.importe || 0)), 0)
}
