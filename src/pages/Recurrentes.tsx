import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useRecurrentes } from '@/hooks/useFinance'
import Skeleton from '@/components/ui/Skeleton'
import { apiErrorMessage } from '@/lib/api'
import Calendario from '@/components/recurrentes/Calendario'
import CuotasDeudas from '@/components/recurrentes/CuotasDeudas'
import DetallePago from '@/components/recurrentes/DetallePago'
import FormularioPago from '@/components/recurrentes/FormularioPago'
import ImporteMesModal from '@/components/recurrentes/ImporteMesModal'
import ListaPagos from '@/components/recurrentes/ListaPagos'
import NuevoPrecioModal from '@/components/recurrentes/NuevoPrecioModal'
import PagoModal from '@/components/recurrentes/PagoModal'
import PagosMes from '@/components/recurrentes/PagosMes'
import type { Ventana } from '@/components/recurrentes/comun'
import Cabecera from '@/components/layout/Cabecera'
import s from '@/components/recurrentes/Recurrentes.module.css'

/** Recurrentes, suscripciones, cuotas de deudas y calendario: cada pestaña con su dirección. */
export default function Recurrentes() {
  const { t } = useTranslation()
  const { vista } = useParams()
  const { data, isLoading, isError, error } = useRecurrentes()
  const [ventanas, setVentanas] = useState<Ventana[]>([])
  const abrir = useCallback((v: Ventana) => setVentanas((l) => [...l, v]), [])
  const cerrar = useCallback(() => setVentanas((l) => l.slice(0, -1)), [])

  // Enlace de otras pantallas: ?pago=7 abre su detalle.
  const [params, setParams] = useSearchParams()
  const pedido = params.get('pago')
  useEffect(() => {
    if (!pedido) return
    abrir({ tipo: 'detalle', id: Number(pedido) })
    setParams({}, { replace: true })
  }, [pedido, abrir, setParams])

  const recs = data ?? []
  const tipoPago = vista === 'suscripciones' ? 'SUSCRIPCION' : 'RECURRENTE'
  const actual = ventanas[ventanas.length - 1]
  const rec = actual && 'id' in actual ? recs.find((r) => r.id === actual.id) : undefined

  return (
    <div className="pantalla-fija">
      <Cabecera pestanas={(
        <nav aria-label={t('nav.recurrentes')}>
          <NavLink to="/recurrentes" end>{t('nav.recurrentes')}</NavLink>
          <NavLink to="/recurrentes/suscripciones">{t('nav.suscripciones')}</NavLink>
          <NavLink to="/recurrentes/deudas">{t('nav.deudas')}</NavLink>
          <NavLink to="/recurrentes/calendario">{t('nav.calendario')}</NavLink>
        </nav>
      )}>
        {vista === 'deudas' ? (
          <Link className="btn-ghost" to="/deudas">Gestionar deudas</Link>
        ) : (
          <button type="button" className={s.btn} onClick={() => abrir({ tipo: 'alta', tipoPago })}>
            + {tipoPago === 'SUSCRIPCION' ? 'Añadir suscripción' : 'Añadir recurrente'}
          </button>
        )}
      </Cabecera>

      {vista === 'deudas' ? (
        <CuotasDeudas />
      ) : isLoading ? (
        <Skeleton width="100%" height={320} radius="var(--r-lg)" />
      ) : isError ? (
        <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
      ) : vista === 'calendario' ? (
        <Calendario recs={recs} abrir={abrir} />
      ) : (
        <ListaPagos recs={recs} tipoPago={tipoPago} abrir={abrir} />
      )}

      {actual?.tipo === 'alta' && <FormularioPago tipoPago={actual.tipoPago} onClose={cerrar} />}
      {actual?.tipo === 'mes' && (
        <PagosMes
          recs={recs}
          anio={actual.anio}
          mes={actual.mes}
          onCambiarMes={(anio, mes) => setVentanas((l) => [...l.slice(0, -1), { tipo: 'mes', anio, mes }])}
          abrir={abrir}
          onClose={cerrar}
        />
      )}
      {rec && actual.tipo === 'detalle' && <DetallePago rec={rec} abrir={abrir} onClose={cerrar} />}
      {rec && actual.tipo === 'pago' && (
        <PagoModal rec={rec} anio={actual.anio} mes={actual.mes} onClose={cerrar} />
      )}
      {rec && actual.tipo === 'editar' && <FormularioPago rec={rec} tipoPago={rec.tipoPago} onClose={cerrar} />}
      {rec && actual.tipo === 'precio' && <NuevoPrecioModal rec={rec} onClose={cerrar} />}
      {rec && actual.tipo === 'importe' && <ImporteMesModal rec={rec} onClose={cerrar} />}
    </div>
  )
}
