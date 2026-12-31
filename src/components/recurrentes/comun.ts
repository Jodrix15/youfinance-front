import { formatEur } from '@/lib/format'
import { fechaCorta } from '@/lib/recurrentes'
import type { TipoPago } from '@/types/api'

export const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

/** Datos de un movimiento en una línea: «4 nov 2026 · Recibo alquiler · 700,00 €». */
export const resumenMovimiento = (m: { fecha: string; descripcion: string | null; importe: number }) =>
  [fechaCorta(m.fecha), m.descripcion, formatEur(m.importe, true)].filter(Boolean).join(' · ')

/**
 * Ventana abierta en Recurrentes. Se guardan apiladas: al cerrar una se vuelve a
 * la que la abrió (el mes → el detalle → el nuevo precio).
 */
export type Ventana =
  | { tipo: 'alta'; tipoPago: TipoPago }
  | { tipo: 'editar' | 'detalle' | 'precio' | 'importe'; id: number }
  | { tipo: 'mes'; anio: number; mes: number }
  /** El pago de un mes concreto. */
  | { tipo: 'pago'; id: number; anio: number; mes: number }

export type AbrirVentana = (v: Ventana) => void
