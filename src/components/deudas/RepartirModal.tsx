import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import { useRepartirGasto } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Movimiento } from '@/types/api'
import { fecha } from './comun'
import FilasPersonas from './FilasPersonas'
import { leerPersonas, personaVacia } from './prestamos'
import s from './Deudas.module.css'

const FORM_ID = 'form-repartir'

/** Apunta quién debe parte de un gasto que ya existe. */
export default function RepartirModal({ movimiento: m, onClose }: { movimiento: Movimiento; onClose: () => void }) {
  const repartir = useRepartirGasto()
  const [personas, setPersonas] = useState([personaVacia()])
  const [error, setError] = useState<string | null>(null)
  const total = Math.abs(Number(m.importe))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (repartir.isPending) return
    const r = leerPersonas(personas, total)
    if ('error' in r) return setError(r.error)
    try {
      await repartir.mutateAsync({ id: m.id, personas: r.deben })
      notifyOk('Apuntado en «Me deben»', 'bottom-center')
      onClose()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={520}
      title={`Te deben una parte de ${formatEur(total)}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={repartir.isPending}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.boton} disabled={repartir.isPending}>
            {repartir.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <p className={s.nota} style={{ marginBottom: 12 }}>
          {[m.descripcion || m.categoriaNombre, fecha(m.fechaTransaccion)].filter(Boolean).join(' · ')}
        </p>
        <FilasPersonas personas={personas} total={total} error={error} onChange={(p) => { setPersonas(p); setError(null) }} />
      </form>
    </Modal>
  )
}
