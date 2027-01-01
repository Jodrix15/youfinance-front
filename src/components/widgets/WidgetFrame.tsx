import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import Desplegable from '@/components/inversiones/Desplegable'
import { useMarco } from './marco'
import s from './Widgets.module.css'

const PUNTOS = 'M3 8h.01M8 8h.01M13 8h.01'

/** Menú «⋯» de un widget: ir a su sección u ocultarlo. */
export function OpcionesWidget() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { titulo, destino, onOcultar } = useMarco()
  if (!destino && !onOcultar) return null
  return (
    <div className={`${s.opciones} widget-no-drag`}>
      <Desplegable boton="" icono={PUNTOS} ariaLabel={t('dashboard.options', { name: titulo })}>
        {(cerrar) => (
          <>
            {destino && (
              <button type="button" className={s.opcion} onClick={() => navigate(destino.ruta)}>
                {t('dashboard.goTo', { section: destino.nombre })}
              </button>
            )}
            {onOcultar && (
              <button type="button" className={s.opcion} onClick={() => { cerrar(); onOcultar() }}>
                {t('dashboard.hide')}
              </button>
            )}
          </>
        )}
      </Desplegable>
    </div>
  )
}

/** Caja de un widget. Se mueve por la cabecera (clase global widget-drag-handle). */
export default function WidgetFrame({ controles, children }: { controles?: ReactNode; children: ReactNode }) {
  const { titulo } = useMarco()
  return (
    <section className={s.marco} aria-label={titulo}>
      <i className={s.asa} aria-hidden="true" />
      <header className={`${s.cabecera} widget-drag-handle`}>
        <h2 className={s.titulo} title={titulo}>{titulo}</h2>
        {controles && <div className={`${s.controles} widget-no-drag`}>{controles}</div>}
        <OpcionesWidget />
      </header>
      <div className={s.cuerpo}>{children}</div>
    </section>
  )
}
