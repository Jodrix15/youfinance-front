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
 * signo: el dinero ni entra ni sale, solo cambia de sitio.
 */
export function Importe({ importe, neutro }: { importe: number; neutro: boolean }) {
  const n = Number(importe)
  if (neutro) return <span className={s.neutro}>{formatEur(Math.abs(n))}</span>
  return (
    <span style={{ color: n < 0 ? 'var(--down)' : 'var(--up)' }}>
      {n < 0 ? '−' : '+'}
      {formatEur(Math.abs(n))}
    </span>
  )
}
