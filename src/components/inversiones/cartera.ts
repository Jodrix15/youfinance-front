import type { CuentaInversionResponse, InversionResponse, RangoPatrimonio, ValoresPasados } from '@/types/api'
import { PALETTE } from '@/lib/chartSetup'
import { colorCuenta, nombreActivo } from './common'

export const PERIODOS: { value: RangoPatrimonio; label: string; largo: string; frase: string }[] = [
  { value: 'M1', label: '1 mes', largo: 'Último mes', frase: 'en 1 mes' },
  { value: 'M3', label: '3 meses', largo: 'Últimos 3 meses', frase: 'en 3 meses' },
  { value: 'M6', label: '6 meses', largo: 'Últimos 6 meses', frase: 'en 6 meses' },
  { value: 'A1', label: '1 año', largo: 'Último año', frase: 'en 1 año' },
]

export type Agrupacion = 'cuenta' | 'categoria' | 'no'

/** Id de las posiciones sin cuenta, también para el back. */
export const ID_SIN_CUENTA = 0

export interface Cuenta {
  id: number
  nombre: string
  color: string
  efectivo: number
}

/** Una línea de la tabla: una posición o el efectivo de una cuenta. */
export interface Fila {
  posicion: InversionResponse | null
  nombre: string
  categoria: string
  color: string
  cuenta: Cuenta
  valor: number
}

export interface Grupo {
  clave: string
  nombre: string
  color: string
  filas: Fila[]
  valor: number
  aportado: number
}

const COLOR_EFECTIVO = '#8b949e'
const CLAVE_EFECTIVO = 'efectivo'

/** Suma de importes sin arrastrar decimales binarios. */
export const sumar = (l: number[]) => Math.round(l.reduce((a, b) => a + Number(b), 0) * 100) / 100

/** Las cuentas de inversión y, si hay posiciones sueltas, una más para ellas. */
export function cuentasDe(cuentas: CuentaInversionResponse[], posiciones: InversionResponse[]): Cuenta[] {
  const l = cuentas.map((c, i) => ({
    id: c.id,
    nombre: c.nombre,
    color: colorCuenta(c.color, i),
    efectivo: Number(c.efectivo),
  }))
  if (posiciones.some((p) => p.cuentaId == null))
    l.push({ id: ID_SIN_CUENTA, nombre: 'Sin cuenta', color: COLOR_EFECTIVO, efectivo: 0 })
  return l
}

export function filasDe(cuentas: Cuenta[], posiciones: InversionResponse[]): Fila[] {
  const categorias = [...new Set(posiciones.map((p) => p.categoriaId))]
  return cuentas.flatMap((cuenta) => {
    const filas: Fila[] = posiciones
      .filter((p) => (p.cuentaId ?? ID_SIN_CUENTA) === cuenta.id)
      .map((p) => ({
        posicion: p,
        nombre: nombreActivo(p),
        categoria: p.categoriaNombre ?? '',
        color: p.categoriaColor ?? PALETTE[categorias.indexOf(p.categoriaId) % PALETTE.length],
        cuenta,
        valor: Number(p.capitalTotal),
      }))
    if (cuenta.efectivo !== 0)
      filas.push({ posicion: null, nombre: 'Efectivo', categoria: 'Efectivo', color: COLOR_EFECTIVO, cuenta, valor: cuenta.efectivo })
    return filas
  })
}

/** Por valor, con el efectivo al final. Por activo, cada posición es su propio grupo. */
export function agrupar(filas: Fila[], por: Agrupacion): Grupo[] {
  const grupos = new Map<string, Grupo>()
  for (const f of filas) {
    const p = f.posicion
    const clave = por === 'cuenta' ? `c-${f.cuenta.id}`
      : !p ? CLAVE_EFECTIVO : por === 'categoria' ? `k-${p.categoriaId}` : `p-${p.id}`
    const g = grupos.get(clave) ?? {
      clave,
      nombre: por === 'cuenta' ? f.cuenta.nombre : por === 'categoria' ? f.categoria : f.nombre,
      color: por === 'cuenta' ? f.cuenta.color : f.color,
      filas: [],
      valor: 0,
      aportado: 0,
    }
    g.filas.push(f)
    grupos.set(clave, g)
  }
  return [...grupos.values()]
    .map((g) => ({
      ...g,
      valor: sumar(g.filas.map((f) => f.valor)),
      aportado: sumar(g.filas.map((f) => f.posicion?.capitalAportado ?? 0)),
    }))
    .sort((a, b) => Number(a.clave === CLAVE_EFECTIVO) - Number(b.clave === CLAVE_EFECTIVO) || b.valor - a.valor)
}

export function totales(filas: Fila[]) {
  const posiciones = filas.filter((f) => f.posicion)
  const valor = sumar(filas.map((f) => f.valor))
  const aportado = sumar(posiciones.map((f) => f.posicion!.capitalAportado))
  const plusvalia = sumar([...posiciones.map((f) => f.valor), -aportado])
  return { valor, aportado, plusvalia, pct: aportado ? (plusvalia / aportado) * 100 : 0, posiciones: posiciones.length }
}

/** Le falta la cantidad: cotiza (o no se ha dicho que no) y su valor va a mano. */
export const faltaCantidad = (p: InversionResponse) => p.cantidad == null && !p.noCotiza

export const detallePosicion = (p: InversionResponse) =>
  p.codigo || (p.cantidad != null ? 'Precio a mano' : p.noCotiza ? 'No cotiza' : 'Sin cantidad')

/** Último valor de cada mes, y hoy; en un mes, uno por semana. */
export function cierres(fechas: string[], valores: ValoresPasados, rango: RangoPatrimonio) {
  const ultimo = fechas.length - 1
  return fechas
    .map((fecha, i) => ({ fecha, valor: valores[i], i }))
    .filter(({ fecha, i }) =>
      i === ultimo || (rango === 'M1' ? (ultimo - i) % 7 === 0 : fecha.slice(0, 7) !== fechas[i + 1].slice(0, 7)))
    .map(({ fecha, valor }) => ({ fecha, valor }))
}

export interface Trozo<T> {
  dato: T
  x: number
  y: number
  ancho: number
  alto: number
}

/** Mosaico: parte la lista en dos mitades parecidas, siempre por el lado más largo. */
export function trocear<T extends { valor: number }>(l: T[], x: number, y: number, ancho: number, alto: number): Trozo<T>[] {
  if (l.length === 0) return []
  if (l.length === 1) return [{ dato: l[0], x, y, ancho, alto }]
  const total = l.reduce((a, b) => a + b.valor, 0)
  let i = 1
  let suma = l[0].valor
  while (i < l.length - 1 && suma + l[i].valor / 2 < total / 2) suma += l[i++].valor
  const parte = suma / total
  const [a, b] = [l.slice(0, i), l.slice(i)]
  return ancho >= alto
    ? [...trocear(a, x, y, ancho * parte, alto), ...trocear(b, x + ancho * parte, y, ancho * (1 - parte), alto)]
    : [...trocear(a, x, y, ancho, alto * parte), ...trocear(b, x, y + alto * parte, ancho, alto * (1 - parte))]
}
