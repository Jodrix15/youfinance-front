import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useGuardarGrupo } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Grupo } from './comun'
import s from '@/pages/Cuentas.module.css'

const FORM_ID = 'form-grupo'

/** Alta (`grupo` null) o cambio de nombre. Se monta al abrirse. */
export default function GrupoModal({ grupo, onClose }: { grupo: Grupo | null; onClose: () => void }) {
  const guardar = useGuardarGrupo()
  const [nombre, setNombre] = useState(grupo?.titulo ?? '')
  const [tipo, setTipo] = useState<'cuentas' | 'deudas'>('cuentas')
  const [falta, setFalta] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) return setFalta(true)
    try {
      await guardar.mutateAsync({
        id: grupo?.id ?? undefined,
        nombre: nombre.trim(),
        deDeudas: grupo ? grupo.deDeudas : tipo === 'deudas',
      })
      notifyOk(grupo ? 'Grupo renombrado' : 'Grupo creado')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={grupo ? 'Cambiar el nombre del grupo' : 'Nuevo grupo'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={guardar.isPending}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={guardar.isPending}>
            {guardar.isPending ? 'Guardando…' : grupo ? 'Guardar' : 'Crear grupo'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={enviar} noValidate>
        <div className={s.campo}>
          <label htmlFor="g-nombre">Nombre</label>
          <input
            id="g-nombre"
            maxLength={60}
            placeholder="Ej: Ahorro para la casa"
            value={nombre}
            aria-invalid={falta}
            onChange={(e) => { setNombre(e.target.value); setFalta(false) }}
          />
          {falta && <div className={s.fieldError}>Escribe un nombre.</div>}
        </div>
        {!grupo && (
          <>
            <Tabs
              options={[{ value: 'cuentas', label: 'Para cuentas' }, { value: 'deudas', label: 'Para deudas' }]}
              value={tipo}
              onChange={setTipo}
            />
            <p className={s.nota}>Después edita cada cuenta para traerla a este grupo.</p>
          </>
        )}
      </form>
    </Modal>
  )
}
