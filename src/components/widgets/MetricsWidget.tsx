import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { cambio } from '@/components/patrimonio/comun'
import { useGastosFijosMes, usePatrimonioEvolucion, useResumenDashboard } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { mesDe, sumarMeses } from '@/lib/gastos'
import type { EvolucionPatrimonio, ValoresPasados } from '@/types/api'
import { useMarco } from './marco'
import { ConSigno } from './piezas'
import WidgetFrame, { OpcionesWidget } from './WidgetFrame'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

/** Lo que ha cambiado en un mes, o desde cuándo se sabe si es menos. */
function Cambio({ ev, valores, deuda }: { ev?: EvolucionPatrimonio; valores?: ValoresPasados; deuda?: boolean }) {
  const { t } = useTranslation()
  const c = cambio(ev, valores, t('metrics.enUnMes'))
  if (!c) return <small>{ev ? t('metrics.sinAnteriores') : ' '}</small>
  return <small><ConSigno valor={c.importe} alReves={deuda} centimos={false} /> {c.frase}</small>
}

export default function MetricsWidget() {
  const { t, i18n } = useTranslation()
  const { titulo } = useMarco()
  const { data, isLoading, isError } = useResumenDashboard()
  const { data: ev } = usePatrimonioEvolucion('M1')
  const mes = mesDe(new Date())
  const { data: fijosAhora } = useGastosFijosMes(mes.anio, mes.mes)

  if (isLoading) return <WidgetFrame><WidgetLoading /></WidgetFrame>
  if (isError || !data) return <WidgetFrame><WidgetError /></WidgetFrame>

  const nombreMes = (n: number) => {
    const m = sumarMeses(mes, n)
    return new Intl.DateTimeFormat(i18n.language, { month: 'long' }).format(new Date(m.anio, m.mes - 1, 1))
  }
  const masFijos = fijosAhora && Math.round((Number(data.gastoFijoProximoMes) - Number(fijosAhora.total)) * 100) / 100

  // Verde si es positivo y rojo si es negativo. Lo que se debe, siempre en rojo.
  const signo = (v: number) => (v > 0 ? s.sube : v < 0 ? s.baja : undefined)
  const tarjetas = [
    { a: '/cuentas', nombre: t('metrics.patrimonioNeto'), valor: data.patrimonioNeto, color: signo(Number(data.patrimonioNeto)), nota: <Cambio ev={ev} valores={ev?.total} /> },
    { a: '/cuentas', nombre: t('metrics.cuentasAhorros'), valor: data.capitalCuentas, color: signo(Number(data.capitalCuentas)), nota: <Cambio ev={ev} valores={ev?.cuentas} /> },
    { a: '/inversiones', nombre: t('metrics.inversiones'), valor: data.capitalInversion, color: signo(Number(data.capitalInversion)), nota: <Cambio ev={ev} valores={ev?.inversiones} /> },
    { a: '/deudas', nombre: t('metrics.deudaTotal'), valor: data.capitalDeuda, color: signo(-Number(data.capitalDeuda)), nota: <Cambio ev={ev} valores={ev?.deudas} deuda /> },
    {
      a: '/recurrentes',
      nombre: t('metrics.gastoFijoDe', { month: nombreMes(1) }),
      valor: data.gastoFijoProximoMes,
      color: s.prevision,
      nota: (
        <small>
          {masFijos === undefined ? ' ' : masFijos === 0
            ? t('metrics.igualQueEn', { month: nombreMes(0) })
            : t(masFijos > 0 ? 'metrics.masQueEn' : 'metrics.menosQueEn', { amount: formatEur(Math.abs(masFijos)), month: nombreMes(0) })}
        </small>
      ),
    },
  ]

  // Sin caja alrededor: se mueve cogiéndolo de cualquier tarjeta.
  return (
    <section className={`${s.resumen} widget-drag-handle`} aria-label={titulo}>
      {tarjetas.map((x) => (
        <Link key={x.nombre} to={x.a} className={s.tarjeta} draggable={false}>
          <span>{x.nombre}</span>
          <b className={x.color}>{formatEur(Number(x.valor))}</b>
          {x.nota}
        </Link>
      ))}
      <OpcionesWidget />
    </section>
  )
}
