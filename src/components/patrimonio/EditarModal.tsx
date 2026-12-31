import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import Select from '@/components/ui/Select'
import Toggle from '@/components/ui/Toggle'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import CuentaInversionModal from '@/components/inversiones/CuentaInversionModal'
import DeudaModal from '@/components/deudas/DeudaModal'
import {
  useCambiarElemento,
  useCerrarCuenta,
  useCuentas,
  useDeudas,
  useEliminarCuenta,
  useEliminarDeuda,
} from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import type { ElementoPatrimonio } from '@/types/api'
import CorregirMesesModal from './CorregirMesesModal'
import { nombreElemento, type Grupo } from './comun'
import s from '@/pages/Cuentas.module.css'

const FORM_ID = 'form-elemento'

interface Props {
  elemento: ElementoPatrimonio
  grupos: Grupo[]
  onClose: () => void
  /** Tras eliminarla. */
  onEliminada?: () => void
}

/** Todo lo que se puede cambiar de una cuenta o una deuda desde Cuentas. Se monta al abrirse. */
export default function EditarModal({ elemento: e, grupos, onClose, onEliminada }: Props) {
  const [paso, setPaso] = useState<'datos' | 'detalle' | 'meses' | 'cerrar'>('datos')
  const { data: cuentas } = useCuentas()
  const { data: deudas } = useDeudas()
  const confirm = useConfirm()
  const cambiar = useCambiarElemento()
  const eliminarCuenta = useEliminarCuenta()
  const eliminarDeuda = useEliminarDeuda()
  const esDeuda = e.clase === 'DEUDA'
  const conSaldo = e.clase === 'CORRIENTE' && !e.cerradaEl
  const deEstaClase = grupos.filter((g) => (g.id == null ? g.clave === e.clase : g.deDeudas === esDeuda))

  const [nombre, setNombre] = useState(nombreElemento(e))
  const [saldo, setSaldo] = useState(String(e.valor))
  const [grupo, setGrupo] = useState(e.grupo)
  const [oculta, setOculta] = useState(e.oculta)
  const [excluida, setExcluida] = useState(e.excluida)
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)

  if (paso === 'meses') return <CorregirMesesModal clave={e.clave} nombre={nombreElemento(e)} onClose={onClose} />
  if (paso === 'cerrar') return <CerrarModal elemento={e} onClose={onClose} />
  if (paso === 'detalle')
    return esDeuda
      ? <DeudaModal deuda={deudas?.find((d) => d.id === e.id) ?? null} onClose={onClose} />
      : (
        <CuentaInversionModal
          open
          cuenta={cuentas?.find((c) => c.id === e.id)}
          onClose={onClose}
          onDeleted={onEliminada}
        />
      )

  async function guardar(ev: FormEvent) {
    ev.preventDefault()
    const n = nombre.trim()
    const importe = saldo.trim() === '' ? NaN : Number(saldo.replace(',', '.'))
    if (!n) return setErr({ field: 'nombre', msg: 'Escribe un nombre.' })
    if (conSaldo && Number.isNaN(importe)) return setErr({ field: 'saldo', msg: 'Indica cuánto hay en la cuenta.' })
    const id = grupos.find((g) => g.clave === grupo)?.id ?? 0
    try {
      await cambiar.mutateAsync({
        clave: e.clave,
        nombre: n === e.nombre ? undefined : n,
        saldoActual: conSaldo && importe !== Number(e.valor) ? importe : undefined,
        grupoId: grupo === e.grupo ? undefined : id,
        oculta: oculta === e.oculta ? undefined : oculta,
        excluida: excluida === e.excluida ? undefined : excluida,
      })
      notifyOk('Cambios guardados')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  async function eliminar() {
    const ok = await confirm({
      title: esDeuda ? 'Eliminar deuda' : 'Eliminar cuenta',
      message: esDeuda ? (
        <>¿Eliminar <strong>{e.nombre}</strong>? También desaparece del patrimonio de los meses pasados. No se puede deshacer.</>
      ) : (
        <>¿Eliminar <strong>{e.nombre}</strong>? Solo se puede si no tiene movimientos ni posiciones; si los tiene, ciérrala. No se puede deshacer.</>
      ),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok || e.id == null) return
    try {
      await (esDeuda ? eliminarDeuda : eliminarCuenta).mutateAsync(e.id)
      notifyOk(esDeuda ? 'Deuda eliminada' : 'Cuenta eliminada')
      onClose()
      onEliminada?.()
    } catch (error) {
      notifyError(error)
    }
  }

  const interruptor = (titulo: string, detalle: string, valor: boolean, poner: (v: boolean) => void) => (
    <div className={s.interruptor}>
      <span><b>{titulo}</b><small>{detalle}</small></span>
      <Toggle checked={valor} onChange={poner} ariaLabel={titulo} />
    </div>
  )
  const guardando = cambiar.isPending || eliminarCuenta.isPending || eliminarDeuda.isPending

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={500}
      title={`Editar ${nombreElemento(e)}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={guardando}>
            {cambiar.isPending ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={guardar} noValidate>
        <div className={s.campo}>
          <label htmlFor="e-nombre">Nombre</label>
          <input
            id="e-nombre"
            maxLength={120}
            value={nombre}
            aria-invalid={err?.field === 'nombre'}
            onChange={(ev) => { setNombre(ev.target.value); setErr(null) }}
          />
          {err?.field === 'nombre' && <div className={s.fieldError}>{err.msg}</div>}
        </div>
        {conSaldo && (
          <div className={s.campo}>
            <label htmlFor="e-saldo">Saldo actual</label>
            <MoneyInput
              id="e-saldo"
              step="0.01"
              value={saldo}
              aria-invalid={err?.field === 'saldo'}
              onChange={(ev) => { setSaldo(ev.target.value); setErr(null) }}
            />
            {err?.field === 'saldo' && <div className={s.fieldError}>{err.msg}</div>}
            <p className={s.nota}>Si lo cambias se corrige el saldo de partida; tus movimientos se quedan igual.</p>
          </div>
        )}
        {deEstaClase.length > 1 && (
          <div className={s.campo}>
            <label>Grupo</label>
            <Select
              value={grupo}
              options={deEstaClase.map((g) => ({ value: g.clave, label: g.titulo }))}
              onChange={setGrupo}
              ariaLabel="Grupo"
            />
          </div>
        )}
        {interruptor('Ocultar en la lista', 'Deja de verse, pero sigue contando en el patrimonio.', oculta, setOculta)}
        {interruptor('No contar en el patrimonio', 'Se ve en la lista, pero no suma en ningún total.', excluida, setExcluida)}
      </form>
      <div className={s.acciones}>
        {esDeuda && <button type="button" className="btn-ghost" onClick={() => setPaso('detalle')}>Importe, cuota y fechas</button>}
        {e.clase === 'INVERSION' && (
          <>
            <button type="button" className="btn-ghost" onClick={() => setPaso('detalle')}>Plataforma, color y efectivo</button>
            <button type="button" className="btn-ghost" onClick={() => setPaso('meses')}>Corregir meses pasados</button>
          </>
        )}
        {!esDeuda && !e.cerradaEl && <button type="button" className="btn-ghost" onClick={() => setPaso('cerrar')}>Cerrar la cuenta</button>}
        <button type="button" className="btn-ghost btn-ghost-danger" onClick={eliminar} disabled={guardando}>Eliminar</button>
      </div>
    </Modal>
  )
}

/** El saldo tiene que ir a otra cuenta: si no, el dinero desaparecería del patrimonio. */
function CerrarModal({ elemento: e, onClose }: { elemento: ElementoPatrimonio; onClose: () => void }) {
  const { data: cuentas } = useCuentas()
  const cerrar = useCerrarCuenta()
  const [destino, setDestino] = useState('')
  const saldo = Number(cuentas?.find((c) => c.id === e.id)?.saldo ?? 0)
  const posibles = (cuentas ?? []).filter((c) => c.id !== e.id && !c.cerradaEl)

  async function confirmar() {
    try {
      await cerrar.mutateAsync({ id: e.id as number, destinoId: saldo === 0 ? null : Number(destino) })
      notifyOk('Cuenta cerrada')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Cerrar ${nombreElemento(e)}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={cerrar.isPending}>Cancelar</button>
          <button
            type="button"
            className={s.btn}
            onClick={confirmar}
            disabled={!cuentas || cerrar.isPending || (saldo !== 0 && !destino)}
          >
            {cerrar.isPending ? 'Cerrando…' : 'Cerrar la cuenta'}
          </button>
        </>
      }
    >
      <p className={s.notaArriba}>
        Sale de la lista y no admite más movimientos. Se guarda todo lo que pasó en ella y puedes reabrirla.
      </p>
      {saldo !== 0 && (
        <div className={s.campo}>
          <label>{saldo > 0 ? `¿A dónde van los ${formatEur(saldo)}?` : `¿Desde dónde cubres los ${formatEur(-saldo)}?`}</label>
          <Select
            value={destino}
            options={posibles.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
            onChange={setDestino}
            placeholder={posibles.length ? 'Elige una cuenta' : 'No tienes otra cuenta'}
            ariaLabel="Cuenta a la que pasa el saldo"
          />
          <p className={s.nota}>Se apunta como transferencia con fecha de hoy.</p>
        </div>
      )}
    </Modal>
  )
}
