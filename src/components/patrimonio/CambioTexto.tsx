import { colorCifra } from '@/lib/cifras'
import { formatEur, formatPct } from '@/lib/format'
import type { Cambio } from './comun'
import s from '@/pages/Cuentas.module.css'

interface Props {
  cambio: Cambio | null
  /** En una deuda, bajar es lo bueno. */
  deuda?: boolean
  /** Con porcentaje y periodo; sin él, solo el importe. */
  completo?: boolean
}

export default function CambioTexto({ cambio, deuda, completo }: Props) {
  if (!cambio)
    return <span className={s.cambio} title="Todavía no hay datos anteriores con los que comparar"><em>Sin datos anteriores</em></span>
  const { importe, pct, frase } = cambio
  const cola = completo && <em>{frase}</em>
  if (importe === 0) return <span className={s.cambio} title={frase}><em>Sin cambios</em> {cola}</span>
  return (
    <span className={s.cambio} title={frase}>
      <span style={{ color: colorCifra(deuda ? 'subida' : 'signo', importe) }}>
        {importe > 0 ? '↗' : '↘'} {formatEur(Math.abs(importe))}
        {completo && pct != null && ` (${formatPct(Math.abs(pct))})`}
      </span>{' '}
      {cola}
    </span>
  )
}
