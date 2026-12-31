import Modal from '@/components/ui/Modal'
import { useEnlazarPago, useSugerenciasPagos } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import {
  ESTADO_LABEL,
  MESES_LARGOS,
  claveMes,
  cobrosDelMes,
  esAnual,
  mayuscula,
  pagados,
  sumaCobros,
  type Cobro,
} from '@/lib/recurrentes'
import type { CandidatoPago, GastoRecurrenteResponse } from '@/types/api'
import { resumenMovimiento, type AbrirVentana } from './comun'
import s from './Recurrentes.module.css'

/** Importe de un cobro, o «Por apuntar» si es variable y aún no se sabe. */
export function ImporteCobro({ cobro }: { cobro: Cobro }) {
  return cobro.importe === null ? (
    <b className={s.pendiente}>Por apuntar</b>
  ) : (
    <b>{formatEur(cobro.importe, true)}</b>
  )
}

/** Pagado, pendiente o sin enlazar. Al pulsarlo se apunta, se enlaza o se ve el pago. */
export function EstadoPago({ cobro, onClick }: { cobro: Cobro; onClick: () => void }) {
  const texto = ESTADO_LABEL[cobro.estado]
  return (
    <button
      type="button"
      className={s.estado}
      data-estado={cobro.estado}
      aria-label={`${cobro.rec.nombre}: ${texto.toLowerCase()}`}
      title={cobro.pago ? 'Ver el pago' : 'Apuntar o enlazar el pago'}
      onClick={onClick}
    >
      {cobro.pago && '✓ '}
      {texto}
    </button>
  )
}

type FilaProps = {
  cobro: Cobro
  anio: number
  mes: number
  abrir: AbrirVentana
  /** Movimiento que parece ser este pago. */
  sugerencia?: CandidatoPago
}

/** Fila de un pago: día, nombre, importe y si está pagado. El nombre abre su ficha. */
export function FilaCobro({ cobro, anio, mes, abrir, sugerencia }: FilaProps) {
  const enlazar = useEnlazarPago()

  async function aceptar(m: CandidatoPago) {
    try {
      await enlazar.mutateAsync({ id: cobro.rec.id, mes: claveMes(anio, mes), transaccionId: m.transaccionId })
      notifyOk(`${cobro.rec.nombre}: pagado`)
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <li>
      <div className={s.cobroFila}>
        <button type="button" className={s.cobro} onClick={() => abrir({ tipo: 'detalle', id: cobro.rec.id })}>
          <i>{cobro.dia}</i>
          <span>{cobro.rec.nombre}</span>
          <ImporteCobro cobro={cobro} />
        </button>
        <EstadoPago cobro={cobro} onClick={() => abrir({ tipo: 'pago', id: cobro.rec.id, anio, mes })} />
      </div>
      {sugerencia && !cobro.pago && (
        <div className={s.sugerencia}>
          <span>¿Es este? {resumenMovimiento(sugerencia)}</span>
          <button
            type="button"
            className="btn-ghost"
            disabled={enlazar.isPending}
            aria-label={`Sí, es el pago de ${cobro.rec.nombre}`}
            onClick={() => aceptar(sugerencia)}
          >
            Sí, enlazar
          </button>
        </div>
      )}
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
  // Si falla, la ventana sirve igual: solo faltan las propuestas.
  const { data: sugerencias } = useSugerenciasPagos(claveMes(anio, mes))
  const cobros = cobrosDelMes(recs, anio, mes)
  const anuales = cobros.filter(esAnual)
  const mensuales = cobros.filter((c) => !esAnual(c))
  const porApuntar = cobros.filter((c) => c.importe === null).length
  const hechos = pagados(cobros)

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
            <FilaCobro
              key={c.rec.id}
              cobro={c}
              anio={anio}
              mes={mes}
              abrir={abrir}
              sugerencia={sugerencias?.find((x) => x.recurrenteId === c.rec.id)?.movimiento}
            />
          ))}
        </ul>
      </section>
    )

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={560}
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
        {porApuntar > 0 && <span className={s.pendiente}>Sin contar {porApuntar} por apuntar</span>}
      </p>
      {hechos.length > 0 && (
        <p className={s.hint}>
          Pagado {formatEur(sumaCobros(hechos), true)}, {hechos.length} de {cobros.length}
        </p>
      )}
      {cobros.length === 0 && <p>No hay pagos este mes.</p>}
      {bloque('Anuales', anuales)}
      {bloque('Mensuales', mensuales)}
      {cobros.some((c) => c.estado === 'SIN_ENLAZAR') && (
        <p className={s.hint}>«Sin enlazar» no quiere decir que no se pagara: no consta con qué movimiento.</p>
      )}
    </Modal>
  )
}
