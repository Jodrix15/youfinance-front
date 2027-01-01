import { Link } from 'react-router-dom'
import { nombreActivo } from '@/components/inversiones/common'
import { fechaCorta } from '@/components/patrimonio/comun'
import { useInversionTotales, useInversiones, useVariacionesInversion } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import { Cifra, ConSigno, Lista, pctConSigno } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

/** Cuánto vale lo invertido y qué se ha movido más en el último mes. */
export default function InversionesWidget() {
  const { data, isLoading, isError } = useInversiones()
  const totales = useInversionTotales()
  const { data: variaciones } = useVariacionesInversion('M1', [])
  const de = (id: number) => variaciones?.posiciones.find((v) => v.inversionId === id)
  const filas = [...(data ?? [])].sort((a, b) => {
    // Sin variación conocida, al final.
    const peso = (id: number) => { const v = de(id); return v ? Math.abs(Number(v.porcentaje)) : -1 }
    return peso(b.id) - peso(a.id) || Number(b.capitalTotal) - Number(a.capitalTotal)
  })
  const total = variaciones?.total == null ? null : Number(variaciones.total)

  return (
    <WidgetFrame>
      {isLoading || totales.isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : filas.length === 0 ? (
        <WidgetEmpty message="Aún no tienes inversiones." enlace={{ a: '/inversiones', texto: 'Ir a Inversiones' }} />
      ) : (
        <>
          <Cifra valor={totales.valorTotal}>
            {total !== null && <><strong style={{ color: colorCifra('signo', total) }}>{pctConSigno(total)}</strong> en un mes · </>}
            ganancia total <ConSigno valor={Number(totales.plusvaliaTotal)} />
          </Cifra>
          <Lista
            de={filas}
            alto={48}
            clave={(i) => i.id}
            enlace={{ a: '/inversiones', texto: 'Ver inversiones' }}
            fila={(i) => {
              const v = de(i.id)
              const desde = v && variaciones && v.desde > variaciones.inicio ? `Desde el ${fechaCorta(v.desde)}` : 'En un mes'
              return (
                <Link to={`/inversiones?posicion=${i.id}`}>
                  <span className={s.texto}><span>{nombreActivo(i)}</span><small>{i.categoriaNombre}</small></span>
                  <span className={s.valor}>
                    <b>{formatEur(Number(i.capitalTotal))}</b>
                    {v
                      ? <small style={{ color: colorCifra('signo', Number(v.porcentaje)) }} title={desde}>{pctConSigno(Number(v.porcentaje))}</small>
                      : <small title="No se sabe cuánto valía hace un mes">—</small>}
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
