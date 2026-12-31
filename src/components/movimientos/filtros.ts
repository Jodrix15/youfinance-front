import type { TipoMovimiento } from '@/types/api'

/** Los filtros del panel. Las fechas y el texto van aparte, siempre a la vista. */
export interface Filtros {
  categorias: number[]
  cuentas: number[]
  tipos: TipoMovimiento[]
  /** Importe sin signo, como se escribe. Vacío = sin límite. */
  min: string
  max: string
}

export const SIN_FILTROS: Filtros = { categorias: [], cuentas: [], tipos: [], min: '', max: '' }

export const TODOS_LOS_TIPOS: TipoMovimiento[] = ['GASTO', 'INGRESO', 'TRANSFERENCIA', 'INVERSION']

export const TIPO_PLURAL: Record<TipoMovimiento, string> = {
  GASTO: 'Gastos',
  INGRESO: 'Ingresos',
  TRANSFERENCIA: 'Transferencias',
  INVERSION: 'Inversiones',
}
