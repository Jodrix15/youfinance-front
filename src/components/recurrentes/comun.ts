import type { TipoPago } from '@/types/api'

export const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

/**
 * Ventana abierta en Recurrentes. Se guardan apiladas: al cerrar una se vuelve a
 * la que la abrió (el mes → el detalle → el nuevo precio).
 */
export type Ventana =
  | { tipo: 'alta'; tipoPago: TipoPago }
  | { tipo: 'editar' | 'detalle' | 'precio' | 'importe'; id: number }
  | { tipo: 'mes'; anio: number; mes: number }

export type AbrirVentana = (v: Ventana) => void
