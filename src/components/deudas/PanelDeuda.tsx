import { useState } from 'react'
import PanelLateral from '@/components/ui/PanelLateral'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useCambiosDeuda, useEliminarDeuda } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { hoyISO } from '@/lib/fecha'
import { formatEur, formatPct } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { tipoDeudaLabel } from '@/lib/tiposDeuda'
import { fecha, sumar, textoAvance, type Deuda } from './comun'
import { DibujoDeuda, Linea, Nada, Pista } from './piezas'
import s from './Deudas.module.css'

const DE_ENTRADA = 5

interface Props {
  deuda: Deuda
  onPagar: () => void
  onEditar: () => void
  onClose: () => void
}

/** Detalle de una deuda, con sus pagos. */
export default function PanelDeuda({ deuda: d, onPagar, onEditar, onClose }: Props) {
  const confirm = useConfirm()
  const eliminar = useEliminarDeuda()

  async function borrar() {
    const ok = await confirm({
      title: 'Eliminar deuda',
      message: (
        <>
          ¿Seguro que quieres eliminar la deuda <strong>{d.nombreDeuda}</strong>? Esta acción no se puede deshacer.
        </>
      ),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await eliminar.mutateAsync(d.id)
      notifyOk('Deuda eliminada')
      onClose()
    } catch (e) {
      notifyError(e)
    }
  }

  const intereses = d.total - Number(d.importe)
  return (
    <PanelLateral
      open
      onClose={onClose}
      title={d.nombreDeuda}
      footer={
        <button type="button" className="btn-ghost btn-ghost-danger" style={{ marginRight: 'auto' }} disabled={eliminar.isPending} onClick={() => void borrar()}>
          Eliminar
        </button>
      }
    >
      <div className={s.principal}>
        <DibujoDeuda deuda={d} grande />
        <div><small>{d.pendiente > 0 ? 'Pendiente' : 'Saldada'}</small><b style={{ color: colorCifra('deuda', d.pendiente) }}>{formatEur(d.pendiente)}</b></div>
      </div>
      <Pista pct={d.avance} color={d.color} />
      <div className={s.extremos}><span>Pagado {formatEur(d.pagado)}</span><span>{textoAvance(d.avance)}</span></div>
      <div className={s.acciones}>
        {d.pendiente > 0 && <button type="button" className={s.boton} onClick={onPagar}>Pagar</button>}
        <button type="button" className={s.suave} onClick={onEditar}>Editar</button>
      </div>
      <section className={s.apartado} aria-label="Datos">
        <h3>Datos</h3>
        <Linea nombre="Acreedor">{d.acreedor}</Linea>
        <Linea nombre="Tipo">{tipoDeudaLabel(d.tipo) ?? 'Sin clasificar'}</Linea>
        <Linea nombre="Cuota">{d.alMes > 0 ? `${formatEur(Number(d.cuota))} al ${d.frecuencia === 'ANUAL' ? 'año' : 'mes'}` : <Nada />}</Linea>
        <Linea nombre="Importe">{formatEur(Number(d.importe))}</Linea>
        <Linea nombre="Interés total">{d.interes == null ? <Nada /> : `${formatPct(Number(d.interes))} (${formatEur(intereses)})`}</Linea>
        <Linea nombre="Total con intereses">{formatEur(d.total)}</Linea>
        <Linea nombre="Inicio">{d.fechaInicio ? fecha(d.fechaInicio) : <Nada />}</Linea>
        <Linea nombre={d.fechaVencimiento && d.fechaVencimiento < hoyISO() ? 'Venció' : 'Vence'}>
          {d.fechaVencimiento ? fecha(d.fechaVencimiento) : <Nada />}
        </Linea>
      </section>
      <Pagos deuda={d} />
    </PanelLateral>
  )
}

function Pagos({ deuda }: { deuda: Deuda }) {
  const { data: cambios, isError, error } = useCambiosDeuda(deuda.id)
  const [todos, setTodos] = useState(false)
  const conFecha = -sumar((cambios ?? []).filter((c) => c.tipo === 'PAGO'), (c) => Number(c.importe))
  const sinFecha = Math.round((deuda.pagado - conFecha) * 100) / 100
  return (
    <section className={s.apartado} aria-label="Pagos">
      <h3>Pagos</h3>
      {isError && <p className={s.nota}>{apiErrorMessage(error)}</p>}
      {cambios?.slice(0, todos ? undefined : DE_ENTRADA).map((c) => (
        <div key={c.id} className={s.linea}>
          <span>
            {c.tipo === 'PAGO' ? 'Pago' : 'Corrección a mano'}
            <small>{[fecha(c.fecha), c.cuentaNombre && `desde ${c.cuentaNombre}`].filter(Boolean).join(' · ')}</small>
          </span>
          <b style={{ color: colorCifra('subida', Number(c.importe)) }}>{Number(c.importe) > 0 ? '+' : '−'}{formatEur(Math.abs(Number(c.importe)))}</b>
        </div>
      ))}
      {cambios && !todos && cambios.length > DE_ENTRADA && (
        <button type="button" className={s.enlace} onClick={() => setTodos(true)}>Ver los {cambios.length}</button>
      )}
      {cambios && (cambios.length === 0 || sinFecha > 0) && (
        <p className={s.nota}>
          {cambios.length === 0 && (sinFecha > 0 ? 'Aún no hay pagos con fecha. ' : 'Aún no hay pagos.')}
          {sinFecha > 0 && `${formatEur(sinFecha)} ya pagados se apuntaron sin ella.`}
        </p>
      )}
    </section>
  )
}
