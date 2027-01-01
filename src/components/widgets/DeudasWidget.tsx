import { Link } from 'react-router-dom'
import { useDeudas, useResumenDeuda } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import { Cifra, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

const pctDe = (parte: number, total: number) => (total > 0 ? Math.min(100, (parte / total) * 100) : 0)

export default function DeudasWidget() {
  const { data, isLoading, isError } = useDeudas()
  // Lo que queda y lo pagado en total, calculados en el backend.
  const resumen = useResumenDeuda()
  const activas = (data ?? []).filter((d) => Number(d.cantidadPendiente) > 0)
  const pagado = pctDe(Number(resumen.data?.totalPagado ?? 0), Number(resumen.data?.totalConIntereses ?? 0))

  return (
    <WidgetFrame>
      {isLoading || resumen.isLoading ? <WidgetLoading /> : isError || resumen.isError ? <WidgetError /> : activas.length === 0 ? (
        <WidgetEmpty message="Sin deudas activas. 🎉" />
      ) : (
        <>
          <Cifra valor={resumen.data?.totalPendiente} tipo="deuda">por pagar · llevas pagado el {Math.round(pagado)} %</Cifra>
          <Lista
            de={activas}
            alto={62}
            clave={(d) => d.id}
            enlace={{ a: '/deudas', texto: 'Ver deudas' }}
            fila={(d) => {
              const pct = pctDe(Number(d.cantidadPagada), Number(d.importeTotal))
              return (
                <Link to="/deudas">
                  <span className={s.texto}>
                    <span className={s.dos}><span>{d.nombreDeuda}</span><b style={{ color: colorCifra('deuda', d.cantidadPendiente) }}>{formatEur(d.cantidadPendiente)}</b></span>
                    <span className={s.barra}><i style={{ width: `${pct}%` }} /></span>
                    <span className={s.dos}><small>{d.acreedor || '—'}</small><small>{Math.round(pct)} % pagado</small></span>
                  </span>
                </Link>
              )
            }}
          />
        </>
      )}
    </WidgetFrame>
  )
}
