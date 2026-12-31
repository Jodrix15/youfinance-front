import { mesLargo } from '@/lib/recurrentes'
import type { CategoriaResponse, CuentaResponse, Movimiento, PagoDe } from '@/types/api'

export type Orden =
  | 'fechaTransaccion'
  | 'importe'
  | 'categoria.nombreCategoria'
  | 'cuenta.nombreCuenta'

export const esTransferencia = (m: Movimiento) => m.tipoMovimiento === 'TRANSFERENCIA'
/** Aportación o venta de una posición: la crea la posición, no se apunta a mano. */
export const esDeInversion = (m: Movimiento) => m.tipoMovimiento === 'INVERSION'

export const textoPagoDe = (p: PagoDe) => `Pago de ${p.nombre}, ${mesLargo(p.mes)}`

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
