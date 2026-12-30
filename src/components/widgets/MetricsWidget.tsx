import { useTranslation } from 'react-i18next'
import { useResumenDashboard } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './MetricsWidget.module.css'

export default function MetricsWidget() {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useResumenDashboard()

  if (isLoading) return <WidgetLoading />
  if (isError || !data) return <WidgetError />

  const { patrimonioNeto, capitalCuentas, capitalInversion, capitalDeuda, gastoFijoProximoMes } =
    data

  const metrics = [
    {
      label: t('metrics.patrimonioNeto'),
      value: formatEur(patrimonioNeto),
      color: patrimonioNeto >= 0 ? 'var(--up)' : 'var(--down)',
    },
    { label: t('metrics.cuentasAhorros'), value: formatEur(capitalCuentas), color: undefined },
    {
      label: t('metrics.inversiones'),
      value: formatEur(capitalInversion),
      color: capitalInversion >= 0 ? 'var(--up)' : 'var(--down)',
    },
    { label: t('metrics.deudaTotal'), value: formatEur(capitalDeuda), color: 'var(--down)' },
    {
      label: t('metrics.gastoFijoProximoMes'),
      value: formatEur(gastoFijoProximoMes),
      color: 'var(--amber)',
    },
  ]

  return (
    <div className={s.grid}>
      {metrics.map((m) => (
        <div key={m.label} className={s.card}>
          <div className={s.label}>{m.label}</div>
          <div className={s.value} style={m.color ? { color: m.color } : undefined}>
            {m.value}
          </div>
        </div>
      ))}
    </div>
  )
}
