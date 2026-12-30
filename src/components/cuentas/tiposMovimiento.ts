import type { TipoMovimiento } from '@/types/api'

export const TIPOS: TipoMovimiento[] = ['GASTO', 'INGRESO', 'TRANSFERENCIA']

export const TIPO_LABEL: Record<TipoMovimiento, string> = {
  GASTO: 'Gasto',
  INGRESO: 'Ingreso',
  INVERSION: 'Inversión',
  TRANSFERENCIA: 'Transferencia',
}
