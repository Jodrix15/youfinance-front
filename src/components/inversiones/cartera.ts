import type { CuentaInversionResponse, InversionResponse, RangoPatrimonio } from '@/types/api'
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
