import type { CSSProperties, ReactNode } from 'react'
import s from './StatCard.module.css'

/** Rejilla responsive de tarjetas KPI. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className={s.grid}>{children}</div>
}

/**
 * Tarjeta KPI: etiqueta + valor destacado. `color` tiñe solo el valor.
 * `hint` es una línea secundaria opcional bajo el valor.
 */
export function StatCard({
  label,
  value,
  color,
  hint,
  onClick,
}: {
  label: string
  value: ReactNode
  color?: string
  hint?: ReactNode
  /** Con él, la tarjeta entera se puede pulsar. */
  onClick?: () => void
}) {
  const Caja = onClick ? 'button' : 'div'
  return (
    <Caja className={s.card} onClick={onClick} type={onClick && 'button'}>
      <div className={s.label}>{label}</div>
      <div className={s.value} style={{ color, '--n': typeof value === 'string' ? value.length : undefined } as CSSProperties}>
        {value}
      </div>
      {hint != null && <div className={s.hint}>{hint}</div>}
    </Caja>
  )
}
