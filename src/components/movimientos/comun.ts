import { formatEur } from '@/lib/format'
import { mesLargo } from '@/lib/recurrentes'
import type { CategoriaResponse, CuentaResponse, Movimiento, MovimientoDeHucha, PagoDe } from '@/types/api'

export type Orden =
  | 'fechaTransaccion'
  | 'importe'
  | 'categoria.nombreCategoria'
  | 'cuenta.nombreCuenta'

export const esTransferencia = (m: Movimiento) => m.tipoMovimiento === 'TRANSFERENCIA'
/** Aportación o venta de una posición: la crea la posición, no se apunta a mano. */
export const esDeInversion = (m: Movimiento) => m.tipoMovimiento === 'INVERSION'

export const textoPagoDe = (p: PagoDe) => `Pago de ${p.nombre}, ${mesLargo(p.mes)}`

/** Cómo sale en la lista un gasto del que te deben una parte, o su devolución. null = es uno normal. */
export function enPrestamos(m: Movimiento): { etiqueta: string; nota: string; categoria?: string } | null {
  if (m.devolucionDe)
    return { etiqueta: `Devolución de ${m.devolucionDe.quien}`, nota: 'no es ingreso', categoria: 'Devolución' }
  const suma = (f: (d: NonNullable<Movimiento['deben']>[number]) => number) =>
    Math.round((m.deben ?? []).reduce((t, d) => t + f(d), 0) * 100) / 100
  // Lo perdido vuelve a ser gasto.
  const deOtros = suma((d) => Number(d.importe) - Number(d.perdido))
  if (!deOtros) return null
  const pendiente = suma((d) => Number(d.pendiente))
  const tuyo = Math.round((Math.abs(Number(m.importe)) - deOtros) * 100) / 100
  return {
    etiqueta: pendiente > 0 ? `Te deben ${formatEur(pendiente)}` : 'Devuelto',
    nota: tuyo > 0 ? `gasto tuyo: ${formatEur(tuyo)}` : 'no es gasto',
    categoria: tuyo > 0 ? undefined : 'Préstamo',
  }
}

const diaMesCorto = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const diaMesAnioCorto = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })

export function fechaCorta(iso: string | null): string {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-').map(Number)
  const formato = a === new Date().getFullYear() ? diaMesCorto : diaMesAnioCorto
  return formato.format(new Date(a, m - 1, d))
}

/** Las dos cuentas de una transferencia, en el sentido en que va el dinero. */
export function sentido(m: Movimiento): { de: string; a: string } {
  const propia = m.cuentaNombre
  const otra = m.cuentaContrapartidaNombre ?? 'otra cuenta'
  return Number(m.importe) < 0 ? { de: propia, a: otra } : { de: otra, a: propia }
}

/** Categorías que admite el movimiento, según su tipo y su cuenta. */
export function categoriasPara(
  m: Movimiento,
  categorias: CategoriaResponse[],
  cuentas: CuentaResponse[],
): CategoriaResponse[] {
  const enInversion = cuentas.find((c) => c.id === m.cuentaId)?.tipo === 'INVERSION'
  return categorias
    .filter((c) => c.tipo === m.tipoMovimiento)
    // En una cuenta de inversión los ingresos son de la familia Inversión.
    .filter((c) => !(enInversion && m.tipoMovimiento === 'INGRESO') || c.origenIngreso === 'INVERSION')
}

/** Cuentas a las que puede pasar el movimiento. */
export function cuentasPara(m: Movimiento, cuentas: CuentaResponse[]): CuentaResponse[] {
  // Una cuenta de inversión no admite gastos nuevos.
  return cuentas.filter(
    (c) =>
      c.id === m.cuentaId ||
      (!c.cerradaEl && (c.tipo !== 'INVERSION' || m.tipoMovimiento !== 'GASTO')),
  )
}

export const textoHucha = (h: MovimientoDeHucha) =>
  `${Number(h.importe) > 0 ? 'A' : 'De'} la hucha ${h.huchaNombre}${h.desde ? `, desde ${h.desde}` : ''}`

/** Los movimientos con los de huchas en su día. Sin estos, el orden es el que llega. */
export function juntar(filas: Movimiento[], deHuchas: MovimientoDeHucha[] = [], dir: 'asc' | 'desc' = 'desc') {
  const todos = [
    ...filas.map((m) => ({ fecha: m.fechaTransaccion, m, h: null as MovimientoDeHucha | null })),
    ...deHuchas.map((h) => ({ fecha: h.fecha, m: null as Movimiento | null, h: h as MovimientoDeHucha | null })),
  ]
  if (deHuchas.length) todos.sort((a, b) => (dir === 'desc' ? 1 : -1) * b.fecha.localeCompare(a.fecha))
  return todos
}

interface Pagina {
  desde: string
  hasta: string
  dir: 'asc' | 'desc'
  /** Fecha del primer movimiento de esta página; sin ella, es la primera. */
  primera?: string
  /** Fecha del primero de la página siguiente; sin ella, es la última. */
  siguiente?: string
}

/** Los movimientos de huchas que tocan en una página de la lista. */
export function deLaPagina(todos: MovimientoDeHucha[], { desde, hasta, dir, primera, siguiente }: Pagina) {
  /** a va antes que b en la lista, o es el mismo día. */
  const antes = (a: string, b: string) => (dir === 'desc' ? a >= b : a <= b)
  return todos.filter(
    ({ fecha }) =>
      (!desde || fecha >= desde) &&
      (!hasta || fecha <= hasta) &&
      (!primera || antes(primera, fecha)) &&
      (!siguiente || !antes(siguiente, fecha)),
  )
}
