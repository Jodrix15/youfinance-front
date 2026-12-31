import Modal from '@/components/ui/Modal'
import { formatEur } from '@/lib/format'
import { MESES_LARGOS, cobrosDelMes, esAnual, mayuscula, sumaCobros, type Cobro } from '@/lib/recurrentes'
import type { GastoRecurrenteResponse } from '@/types/api'
import type { AbrirVentana } from './comun'
import s from './Recurrentes.module.css'

/** Importe de un cobro, o «Por apuntar» si es variable y aún no se sabe. */
export function ImporteCobro({ cobro }: { cobro: Cobro }) {
  return cobro.importe === null ? (
    <b className={s.pendiente}>Por apuntar</b>
  ) : (
    <b>{formatEur(cobro.importe, true)}</b>
  )
}

/** Fila de un pago: día, nombre e importe. Abre su ficha. */
export function FilaCobro({ cobro, abrir }: { cobro: Cobro; abrir: AbrirVentana }) {
  return (
    <li>
      <button type="button" className={s.cobro} onClick={() => abrir({ tipo: 'detalle', id: cobro.rec.id })}>
        <i>{cobro.dia}</i>
        <span>{cobro.rec.nombre}</span>
        <ImporteCobro cobro={cobro} />
      </button>
    </li>
  )
}

type Props = {
  recs: GastoRecurrenteResponse[]
  anio: number
  mes: number
  onCambiarMes: (anio: number, mes: number) => void
  abrir: AbrirVentana
  onClose: () => void
}

/** Ventana con todos los pagos de un mes, con los anuales aparte. */
export default function PagosMes({ recs, anio, mes, onCambiarMes, abrir, onClose }: Props) {
  const cobros = cobrosDelMes(recs, anio, mes)
  const anuales = cobros.filter(esAnual)
  const mensuales = cobros.filter((c) => !esAnual(c))
  const pendientes = cobros.filter((c) => c.importe === null).length

  function mover(paso: number) {
    const d = new Date(anio, mes + paso, 1)
    onCambiarMes(d.getFullYear(), d.getMonth())
  }

  const bloque = (titulo: string, lista: Cobro[]) =>
    lista.length > 0 && (
      <section>
        <h3 className={s.mesBloque}>
          {titulo} <span>{formatEur(sumaCobros(lista), true)}</span>
        </h3>
        <ul>
          {lista.map((c) => (
            <FilaCobro key={c.rec.id} cobro={c} abrir={abrir} />
          ))}
        </ul>
      </section>
    )

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={480}
      title="Pagos del mes"
      footer={
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className={s.yearNav}>
        <button type="button" onClick={() => mover(-1)} aria-label="Mes anterior">‹</button>
        <strong aria-live="polite">
          {mayuscula(MESES_LARGOS[mes])} {anio}
        </strong>
        <button type="button" onClick={() => mover(1)} aria-label="Mes siguiente">›</button>
      </div>
      <p className={s.mesTotal}>
        <b>{formatEur(sumaCobros(cobros), true)}</b>
        {pendientes > 0 && <span className={s.pendiente}>Sin contar {pendientes} por apuntar</span>}
      </p>
      {cobros.length === 0 && <p>No hay pagos este mes.</p>}
      {bloque('Anuales', anuales)}
      {bloque('Mensuales', mensuales)}
    </Modal>
  )
}
