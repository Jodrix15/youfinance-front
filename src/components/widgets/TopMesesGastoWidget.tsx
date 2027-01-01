import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFlujoCaja } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { gastosDelMes } from './enlaces'
import { Pasos } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

export default function TopMesesGastoWidget() {
  // Empieza en el último año terminado.
  const [anio, setAnio] = useState(() => new Date().getFullYear() - 1)
  // Gasto por mes, agregado en el backend (flujo de caja).
  const { data, isLoading, isError } = useFlujoCaja(anio)
  const top = (data ?? [])
    .map((m) => ({ mes: m.mes, total: Number(m.gastos || 0) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  return (
    <WidgetFrame controles={<Pasos que="Año" texto={String(anio)} onPaso={(x) => setAnio(anio + x)} />}>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : top.length === 0 ? (
        <WidgetEmpty message={`Sin gastos en ${anio}.`} />
      ) : (
        <ul className={`${s.lista} ${s.repartida}`}>
          {top.map((x, i) => (
            <li key={x.mes} className={s.fila}>
              <Link to={gastosDelMes({ anio, mes: x.mes })}>
                <span className={s.texto}>
                  <span className={s.dos}><span>{i + 1}. {mayuscula(MESES_LARGOS[x.mes - 1])}</span><b>{formatEur(x.total)}</b></span>
                  <span className={s.barra}><i style={{ width: `${(x.total / top[0].total) * 100}%` }} /></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  )
}
