import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import { tituloDia } from '@/lib/fecha'
import type { TotalDia } from '@/types/api'
import s from './Movimientos.module.css'

/** Fecha, número de movimientos e ingresos menos gastos de un día. */
export function TituloDia({ fecha, dia }: { fecha: string | null; dia?: TotalDia }) {
  const { titulo, detalle } = fecha ? tituloDia(fecha) : { titulo: 'Sin fecha', detalle: '' }
  return (
    <>
      <span className={s.diaTitulo}>{titulo}</span> {detalle}
      {dia && (
        <span className={s.diaCuenta}>
          {' '}· {dia.movimientos} movimiento{dia.movimientos === 1 ? '' : 's'}
        </span>
      )}
    </>
  )
}

export function TotalDelDia({ dia }: { dia?: TotalDia }) {
  if (dia?.total == null) return null
  const total = Number(dia.total)
  return <>{`${total < 0 ? '−' : total > 0 ? '+' : ''}${formatEur(Math.abs(total))}`}</>
}

/**
 * Importe con su signo. En una transferencia vista desde todas las cuentas no hay
 * signo: el dinero ni entra ni sale, solo cambia de sitio. `nota` va debajo: lo que
 * cuenta de verdad cuando una parte es de otros.
 */
export function Importe({ importe, neutro, nota }: { importe: number; neutro: boolean; nota?: string }) {
  const n = Number(importe)
  if (neutro) return <span className={s.neutro}>{formatEur(Math.abs(n))}</span>
  return (
    // Lo que vuelve no es un ingreso: sin el verde.
    <span style={{ color: nota && n > 0 ? undefined : colorCifra('signo', n) }}>
      {n < 0 ? '−' : '+'}
      {formatEur(Math.abs(n))}
      {nota && <small className={s.notaImporte}>{nota}</small>}
    </span>
  )
}
