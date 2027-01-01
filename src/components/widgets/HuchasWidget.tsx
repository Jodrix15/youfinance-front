import { Link } from 'react-router-dom'
import Dibujo from '@/components/huchas/Dibujo'
import { cuando, porcentaje } from '@/components/huchas/comun'
import { useHuchas } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { Cifra, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

export default function HuchasWidget() {
  const { data, isLoading, isError } = useHuchas()
  const activas = data?.huchas.filter((h) => !h.archivadaEl) ?? []

  return (
    <WidgetFrame>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : activas.length === 0 ? (
        <WidgetEmpty message="No tienes huchas en marcha." enlace={{ a: '/huchas', texto: 'Crear una' }} />
      ) : (
        <>
          <Cifra valor={activas.reduce((a, h) => a + Number(h.disponible), 0)}>
            apartados en {activas.length} {activas.length === 1 ? 'hucha' : 'huchas'}
          </Cifra>
          <Lista
            de={activas}
            alto={62}
            clave={(h) => h.id}
            enlace={{ a: '/huchas', texto: 'Ver huchas' }}
            fila={(h) => (
              <Link to={`/huchas/${h.id}`}>
                <span className={s.dibujo}><Dibujo imagen={h.imagen} /></span>
                <span className={s.texto}>
                  <span className={s.dos}><span>{h.nombre}</span><b>{formatEur(Number(h.avance))}</b></span>
                  {h.meta == null ? <small>Sin meta</small> : (
                    <>
                      <span className={s.barra}><i style={{ width: `${porcentaje(h)}%` }} /></span>
                      <span className={s.dos}>
                        <small>{Math.floor(porcentaje(h))} % de {formatEur(Number(h.meta), false)}</small>
                        <small>{cuando(h)}</small>
                      </span>
                    </>
                  )}
                </span>
              </Link>
            )}
          />
        </>
      )}
    </WidgetFrame>
  )
}
