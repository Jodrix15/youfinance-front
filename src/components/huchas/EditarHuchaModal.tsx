import { useState, type FormEvent } from 'react'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { useEditarHucha } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Hucha } from '@/types/api'
import Dibujo, { ElegirDibujo, dibujoDe } from './Dibujo'
import { BajaAlGastar, Campo, CampoFechaMeta, fallo } from './campos'
import { importeDe, vistaPrevia } from './comun'
import s from './Huchas.module.css'

const FORM_ID = 'form-hucha'
const texto = (n: number | null) => (n == null ? '' : String(n))

export default function EditarHuchaModal({ hucha, onClose }: { hucha: Hucha; onClose: () => void }) {
  const [anioIni = '', mesIni = ''] = hucha.fechaMeta?.split('-') ?? []
  const [f, setF] = useState({
    nombre: hucha.nombre, imagen: hucha.imagen, meta: texto(hucha.meta), mes: mesIni, anio: anioIni,
    aportacion: texto(hucha.aportacionMes), baja: hucha.bajaAlGastar,
  })
  const [err, setErr] = useState<{ campo: string; msg: string } | null>(null)
  const [tocado, setTocado] = useState(false)
  const editar = useEditarHucha()
  const confirm = useConfirm()

  function set(c: Partial<typeof f>) {
    setF((a) => ({ ...a, ...c }))
    setErr(null)
    setTocado(true)
  }

  const meta = importeDe(f.meta)
  const aportacion = importeDe(f.aportacion)
  const datos = {
    nombre: f.nombre.trim(), imagen: f.imagen, meta,
    fechaMeta: f.mes && f.anio ? `${f.anio}-${f.mes}` : null, aportacionMes: aportacion, bajaAlGastar: f.baja,
  }
  const hace = vistaPrevia({ ...datos, guardado: Number(f.baja ? hucha.disponible : hucha.guardado) }).haceFaltaMes

  async function salir() {
    if (tocado && !(await confirm({ title: 'Salir sin guardar', message: 'Se perderán los cambios de la hucha.', confirmText: 'Salir' }))) return
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const mal = fallo(f, meta) ?? (Number.isNaN(aportacion) ? { campo: 'aportacion', msg: 'Revisa el importe.' } : null)
    if (mal) return setErr(mal)
    try {
      await editar.mutateAsync({ id: hucha.id, ...datos })
      notifyOk('Hucha actualizada')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }
  const error = (campo: string) => (err?.campo === campo ? err.msg : undefined)

  return (
    <Modal
      open
      onClose={salir}
      maxWidth={560}
      closeOnBackdrop={!tocado}
      title="Editar hucha"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={salir}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={editar.isPending}>{editar.isPending ? 'Guardando…' : 'Guardar'}</button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.muestra} style={{ background: dibujoDe(f.imagen).fondo }}><Dibujo imagen={f.imagen} grande /></div>
        <ElegirDibujo valor={f.imagen} onChange={(imagen) => set({ imagen })} />
        <Campo id="hucha-nombre" label="Nombre" error={error('nombre')}>
          <input id="hucha-nombre" data-autofocus maxLength={80} value={f.nombre} aria-invalid={!!error('nombre')} placeholder="Ej.: Vacaciones" onChange={(e) => set({ nombre: e.target.value })} />
        </Campo>
        <div className={s.dosCampos}>
          <Campo id="hucha-meta" label="Meta (opcional)" error={error('meta')}>
            <MoneyInput id="hucha-meta" step="0.01" min="0" placeholder="0,00" value={f.meta} aria-invalid={!!error('meta')} onChange={(e) => set({ meta: e.target.value })} />
          </Campo>
          <CampoFechaMeta mes={f.mes} anio={f.anio} onChange={set} error={error('fecha')} />
        </div>
        <Campo
          id="hucha-aportacion"
          label="Cuánto piensas apartar al mes (opcional)"
          error={error('aportacion')}
          nota={hace ? `Para llegar a tiempo hacen falta ${formatEur(hace)} al mes.` : 'Con meta, fecha y esto, te dice si vas a tiempo.'}
        >
          <MoneyInput id="hucha-aportacion" step="0.01" min="0" placeholder="0,00" value={f.aportacion} onChange={(e) => set({ aportacion: e.target.value })} />
        </Campo>
        <BajaAlGastar valor={f.baja} onChange={(baja) => set({ baja })} />
      </form>
    </Modal>
  )
}
