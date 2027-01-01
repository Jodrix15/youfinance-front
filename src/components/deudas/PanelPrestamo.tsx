import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import PanelLateral from '@/components/ui/PanelLateral'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useEliminarPrestamo, usePerderPrestamo } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { fecha, textoAvance } from './comun'
import { Iniciales, Linea, Nada, Pista } from './piezas'
import type { Prestamo } from './prestamos'
import s from './Deudas.module.css'

interface Props {
  prestamo: Prestamo
  onCobrar: () => void
  onEditar: () => void
  onClose: () => void
}

/** Detalle de lo que debe una persona, con lo que ha ido devolviendo. */
export default function PanelPrestamo({ prestamo: p, onCobrar, onEditar, onClose }: Props) {
  const confirm = useConfirm()
  const eliminar = useEliminarPrestamo()
  const perder = usePerderPrestamo()
  const ocupado = eliminar.isPending || perder.isPending

  async function hacer(accion: () => Promise<unknown>, aviso: string, pregunta?: { title: string; message: ReactNode; confirmText: string }) {
    if (pregunta && !(await confirm({ ...pregunta, variant: 'danger' }))) return false
    try {
      await accion()
      notifyOk(aviso, 'bottom-center')
      return true
    } catch (e) {
      notifyError(e)
      return false
    }
  }

  const darPorPerdido = () =>
    hacer(() => perder.mutateAsync({ id: p.id, perdido: true }), p.movimiento ? 'Cuenta como gasto' : 'Dado por perdido', {
      title: 'Dar por perdido',
      message: p.movimiento ? (
        <>
          Los <strong>{formatEur(p.pendiente)}</strong> que te debe {p.quien} pasarán a contar como gasto tuyo, con fecha{' '}
          {fecha(p.movimiento.fecha)}. El saldo de tus cuentas y tu patrimonio no cambian.
        </>
      ) : (
        <>
          Dejarás de esperar los <strong>{formatEur(p.pendiente)}</strong> que te debe {p.quien}. Como no está enlazado con ningún
          movimiento, no contará como gasto. El saldo de tus cuentas y tu patrimonio no cambian.
        </>
      ),
      confirmText: 'Dar por perdido',
    })

  async function borrar() {
    const hecho = await hacer(() => eliminar.mutateAsync(p.id), 'Eliminado', {
      title: 'Eliminar',
      message: (
        <>
          ¿Seguro que quieres eliminar lo que te debe <strong>{p.quien}</strong>?{' '}
          {p.movimiento || p.cobros.length > 0
            ? 'Sus movimientos se quedan, y vuelven a contar como gastos e ingresos.'
            : 'Esta acción no se puede deshacer.'}
        </>
      ),
      confirmText: 'Eliminar',
    })
    if (hecho) onClose()
  }

  return (
    <PanelLateral
      open
      onClose={onClose}
      title={p.quien}
      footer={
        <>
          {p.pendiente > 0 && <button type="button" className="btn-ghost" disabled={ocupado} onClick={() => void darPorPerdido()}>Dar por perdido</button>}
          {p.perdidoEl && (
            <button type="button" className="btn-ghost" disabled={ocupado} onClick={() => void hacer(() => perder.mutateAsync({ id: p.id, perdido: false }), 'Vuelve a salir como pendiente')}>
              Volver a esperarlo
            </button>
          )}
          <button type="button" className="btn-ghost btn-ghost-danger" disabled={ocupado} onClick={() => void borrar()}>Eliminar</button>
        </>
      }
    >
      <div className={s.principal}>
        <Iniciales nombre={p.quien} color={p.color} grande />
        <div>
          <small>{p.perdidoEl ? 'Dado por perdido' : p.pendiente > 0 ? 'Te debe' : 'Devuelto'}</small>
          <b>{formatEur(p.perdido || p.pendiente || p.importe)}</b>
        </div>
      </div>
      <Pista pct={p.avance} color={p.color} />
      <div className={s.extremos}><span>Devuelto {formatEur(p.devuelto)}</span><span>{textoAvance(p.avance)}</span></div>
      <div className={s.acciones}>
        {p.pendiente > 0 && <button type="button" className={s.boton} onClick={onCobrar}>Me ha pagado</button>}
        <button type="button" className={s.suave} onClick={onEditar}>Editar</button>
      </div>
      <section className={s.apartado} aria-label="Datos">
        <h3>Datos</h3>
        <Linea nombre="Por qué">{p.motivo || <Nada />}</Linea>
        <Linea nombre="Importe">{formatEur(p.importe)}</Linea>
        <Linea nombre="Desde">{fecha(p.fecha)}</Linea>
        <Linea nombre="Previsto">{!p.prevista ? <Nada /> : p.tarde ? <span className={s.tarde}>{fecha(p.prevista)}</span> : fecha(p.prevista)}</Linea>
        <Linea nombre="Movimiento">
          {p.movimiento ? (
            <Link to={`/movimientos?desde=${p.movimiento.fecha}&hasta=${p.movimiento.fecha}&ver=${p.movimiento.id}`}>
              {p.movimiento.descripcion || 'Ver'}
            </Link>
          ) : 'Sin enlazar'}
        </Linea>
      </section>
      <section className={s.apartado} aria-label="Devoluciones">
        <h3>Devoluciones</h3>
        {p.cobros.map((c) => (
          <div key={c.id} className={s.linea}>
            <span>{c.descripcion || 'Devolución'}<small>{fecha(c.fecha)} · en {c.cuentaNombre}</small></span>
            <b>{formatEur(Number(c.importe))}</b>
          </div>
        ))}
        {p.cobros.length === 0 && <p className={s.nota}>Todavía no te ha devuelto nada.</p>}
      </section>
    </PanelLateral>
  )
}
