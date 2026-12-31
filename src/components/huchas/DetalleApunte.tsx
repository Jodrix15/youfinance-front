import { Link } from 'react-router-dom'
import { fechaCorta } from '@/components/patrimonio/comun'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import PanelLateral from '@/components/ui/PanelLateral'
import { useBorrarMovimientoHucha } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { ApunteHucha, Hucha } from '@/types/api'
import { conSigno, tituloApunte } from './comun'
import panel from '@/components/inversiones/Cartera.module.css'
import s from './Huchas.module.css'

/** Un movimiento de una hucha, en el panel lateral. */
export default function DetalleApunte({ apunte: a, hucha: h, onClose, onBack }: { apunte: ApunteHucha; hucha: Hucha; onClose: () => void; onBack?: () => void }) {
  const borrar = useBorrarMovimientoHucha()
  const confirm = useConfirm()
  const importe = Number(a.importe)
  const propio = a.movimientoId != null

  async function eliminar() {
    const ok = await confirm({
      title: 'Eliminar movimiento',
      message: importe > 0
        ? <>¿Eliminarlo? {formatEur(importe)} salen de la hucha y vuelven a {a.otraHucha ?? 'lo libre'}. El saldo de la cuenta no cambia.</>
        : <>¿Eliminarlo? {formatEur(-importe)} vuelven a la hucha desde {a.otraHucha ?? 'lo libre'}. El saldo de la cuenta no cambia.</>,
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await borrar.mutateAsync(a.movimientoId!)
      notifyOk('Movimiento eliminado')
      ;(onBack ?? onClose)()
    } catch (e) {
      notifyError(e)
    }
  }
  const dato = (nombre: string, valor: string) => <div className={panel.dato}><span>{nombre}</span><b>{valor}</b></div>
  const buscar = new URLSearchParams({ cuenta: String(h.cuentaId), ...(a.descripcion ? { q: a.descripcion } : {}) })
  return (
    <PanelLateral
      open
      onClose={onClose}
      onBack={onBack}
      title="Detalle del movimiento"
      footer={propio && !h.archivadaEl
        ? <button type="button" className={`btn-ghost btn-ghost-danger ${panel.izquierda}`} disabled={borrar.isPending} onClick={eliminar}>Eliminar</button>
        : undefined}
    >
      <div className={panel.centro}>
        <b>{tituloApunte(a)}</b>
        <small>{fechaCorta(a.fecha)} · {h.cuentaNombre}</small>
        <div className={panel.grande}>{conSigno(importe)}</div>
      </div>
      {propio ? (
        <>
          {dato('Sentido', importe > 0 ? 'Entra en la hucha' : 'Sale de la hucha')}
          {dato(importe > 0 ? 'Desde' : 'A', a.otraHucha ?? 'Lo libre de la cuenta')}
          {a.origen === 'IMPORTADO' && dato('Origen', 'CSV del banco')}
          {dato('En el presupuesto', a.enPresupuesto ? 'Sí' : 'No')}
          <p className={s.nota}>No es un gasto ni un ingreso: no cuenta en tus categorías ni cambia tu patrimonio.</p>
        </>
      ) : (
        <>
          {dato('Categoría', a.categoria ?? 'Transferencia')}
          <p className={s.nota}>
            Es un movimiento de la cuenta. Se cambia en <Link to={`/movimientos?${buscar}`}>Movimientos</Link>.
          </p>
        </>
      )}
    </PanelLateral>
  )
}
