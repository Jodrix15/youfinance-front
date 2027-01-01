import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { cambio } from '@/components/patrimonio/comun'
import { useGastosFijosMes, usePatrimonioEvolucion, useResumenDashboard } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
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

  const tarjetas = [
    { a: '/cuentas', nombre: t('metrics.patrimonioNeto'), valor: data.patrimonioNeto, color: colorCifra('signo', data.patrimonioNeto), nota: <Cambio ev={ev} valores={ev?.total} /> },
    { a: '/cuentas', nombre: t('metrics.cuentasAhorros'), valor: data.capitalCuentas, color: colorCifra('signo', data.capitalCuentas), nota: <Cambio ev={ev} valores={ev?.cuentas} /> },
    { a: '/inversiones', nombre: t('metrics.inversiones'), valor: data.capitalInversion, color: colorCifra('signo', data.capitalInversion), nota: <Cambio ev={ev} valores={ev?.inversiones} /> },
    { a: '/deudas', nombre: t('metrics.deudaTotal'), valor: data.capitalDeuda, color: colorCifra('deuda', data.capitalDeuda), nota: <Cambio ev={ev} valores={ev?.deudas} deuda /> },
    {
      a: '/recurrentes',
      nombre: t('metrics.gastoFijoDe', { month: nombreMes(1) }),
      valor: data.gastoFijoProximoMes,
      color: colorCifra('prevision', data.gastoFijoProximoMes),
      nota: (
        <small>
          {masFijos === undefined ? ' ' : masFijos === 0
            ? t('metrics.igualQueEn', { month: nombreMes(0) })
            : t(masFijos > 0 ? 'metrics.masQueEn' : 'metrics.menosQueEn', { amount: formatEur(Math.abs(masFijos)), month: nombreMes(0) })}
        </small>
      ),
    },
  ]

  const letras = Math.max(...tarjetas.map((x) => formatEur(Number(x.valor)).length))

  // Sin caja alrededor: se mueve cogiéndolo de cualquier tarjeta.
  return (
    <section className={`${s.resumen} widget-drag-handle`} style={{ '--n': letras } as CSSProperties} aria-label={titulo}>
      {tarjetas.map((x) => (
        <Link key={x.nombre} to={x.a} className={s.tarjeta} draggable={false}>
          <span>{x.nombre}</span>
          <b style={{ color: x.color }}>{formatEur(Number(x.valor))}</b>
          {x.nota}
        </Link>
      ))}
      <OpcionesWidget />
    </section>
  )
}
