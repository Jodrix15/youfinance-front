import { PALETTE } from '@/lib/chartSetup'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { sinAcentos } from '@/lib/texto'
import type { Movimiento, PersonaDebe, PrestamoResponse } from '@/types/api'
import { sumar } from './comun'

/** Lo que debe una persona, con lo que se calcula para pintarlo. */
export interface Prestamo extends PrestamoResponse {
  color: string
  /** Parte devuelta, de 0 a 100. */
  avance: number
  /** Ya tenía que haberlo devuelto. */
  tarde: boolean
}

/** Cada persona lleva siempre el mismo color, deba lo que deba. */
export function prepararPrestamos(prestamos: PrestamoResponse[], hoy = hoyISO()): Prestamo[] {
  const todos = [...prestamos].sort((a, b) => a.id - b.id)
  const personas = [...new Set(todos.map((p) => p.quien))]
  return todos.map((p) => {
    const importe = Number(p.importe)
    const pendiente = Number(p.pendiente)
    return {
      ...p,
      importe,
      pendiente,
      devuelto: Number(p.devuelto),
      perdido: Number(p.perdido),
      color: PALETTE[personas.indexOf(p.quien) % PALETTE.length],
      avance: importe > 0 ? (Number(p.devuelto) / importe) * 100 : 0,
      tarde: pendiente > 0 && !!p.prevista && p.prevista < hoy,
    }
  })
}

export const totalMeDeben = (l: PrestamoResponse[]) => Math.round(sumar(l, (p) => Number(p.pendiente)) * 100) / 100

const centimos = (n: number) => Math.round(n * 100)

/** El texto del movimiento nombra a esa persona. */
export const nombraA = (texto: string | null | undefined, quien: string) =>
  sinAcentos(texto ?? '').includes(sinAcentos(quien))

/** Ingresos que pueden ser la devolución, primero los que la nombran y los últimos. */
export function posiblesDevoluciones(p: PrestamoResponse, movs: Movimiento[], corrientes: Set<number>): Movimiento[] {
  return movs
    .filter((m) =>
      m.tipoMovimiento === 'INGRESO' && !m.devolucionDe && m.cuentaId != null && corrientes.has(m.cuentaId) &&
      m.fechaTransaccion >= p.fecha && Number(m.importe) <= Number(p.pendiente))
    .sort((a, b) =>
      Number(nombraA(b.descripcion, p.quien)) - Number(nombraA(a.descripcion, p.quien)) ||
      b.fechaTransaccion.localeCompare(a.fechaTransaccion) || b.id - a.id)
}

/** Una fila de «quién y cuánto» mientras se escribe. */
export interface Persona {
  clave: number
  quien: string
  importe: string
}
export const personaVacia = (clave = 1): Persona => ({ clave, quien: '', importe: '' })

/** Lo que falla en el reparto, o a quién apuntar cuánto. */
export function leerPersonas(personas: Persona[], total: number): { error: string } | { deben: PersonaDebe[] } {
  const con = personas.filter((p) => p.quien.trim() || p.importe)
  if (!con.length || con.some((p) => !p.quien.trim() || !(centimos(Number(p.importe)) > 0)))
    return { error: 'Pon el nombre y el importe de cada persona.' }
  const deben = con.map((p) => ({ quien: p.quien.trim(), importe: centimos(Number(p.importe)) / 100 }))
  if (centimos(sumar(deben, (d) => d.importe)) > centimos(total))
    return { error: `Lo que te deben no puede pasar de ${formatEur(total)}.` }
  return { deben }
}
