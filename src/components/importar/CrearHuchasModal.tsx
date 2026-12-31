import { useState, type FormEvent } from 'react'
import { importeDe } from '@/components/huchas/comun'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { formatEur } from '@/lib/format'
import s from '@/components/huchas/Huchas.module.css'

const FORM_ID = 'form-huchas-del-archivo'

interface Props {
  cuenta: string
  libre: number
  /** `parecida`: ya hay una con un nombre parecido, así que no se marca sola. `guardado`: ya estaba prevista. */
  huchas: { nombre: string; parecida?: string; guardado?: number }[]
  onGuardar: (huchas: { nombre: string; guardado: number }[]) => void
  onClose: () => void
}

/** Qué huchas del archivo se crearán al importar y cuánto tenían. Aquí no se crea nada. */
export default function CrearHuchasModal({ cuenta, libre, huchas, onGuardar, onClose }: Props) {
  const [marcadas, setMarcadas] = useState(() => new Set(huchas.filter((h) => !h.parecida).map((h) => h.nombre)))
  const [tenian, setTenian] = useState<Record<string, string>>(() =>
    Object.fromEntries(huchas.filter((h) => h.guardado).map((h) => [h.nombre, String(h.guardado)])))
  const [err, setErr] = useState('')
  const elegidas = huchas.filter((h) => marcadas.has(h.nombre))

  function submit(e: FormEvent) {
    e.preventDefault()
    const nuevas = elegidas.map((h) => ({ nombre: h.nombre, guardado: importeDe(tenian[h.nombre] ?? '') ?? 0 }))
    if (nuevas.some((n) => Number.isNaN(n.guardado))) return setErr('Revisa los importes.')
    if (nuevas.reduce((t, n) => t + n.guardado, 0) > libre + 0.004) return setErr(`En ${cuenta} solo hay ${formatEur(libre)} libres.`)
    onGuardar(nuevas)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={480}
      title={`Huchas nuevas en ${cuenta}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={elegidas.length === 0 && huchas.every((h) => h.guardado == null)}>
            Guardar
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <p className={s.nota}>
          Se crearán al importar; si no importas, no se crea ninguna. Pon lo que ya tenían antes de los movimientos del
          archivo: sale de lo libre de la cuenta y el saldo no cambia. La imagen y la meta se ponen después, en Huchas.
        </p>
        {huchas.map((h) => (
          <div key={h.nombre} className={s.dosCampos}>
            <label className={s.casilla}>
              <input
                type="checkbox"
                checked={marcadas.has(h.nombre)}
                onChange={() =>
                  setMarcadas((m) => {
                    const n = new Set(m)
                    if (!n.delete(h.nombre)) n.add(h.nombre)
                    return n
                  })}
              />
              <span>{h.nombre}{h.parecida && <small>Ya tienes «{h.parecida}». Márcala solo si es otra.</small>}</span>
            </label>
            <div className={s.campo}>
              <MoneyInput
                aria-label={`Lo que ya tenía ${h.nombre}`}
                placeholder="0,00"
                min="0"
                step="0.01"
                value={tenian[h.nombre] ?? ''}
                disabled={!marcadas.has(h.nombre)}
                onChange={(e) => setTenian((t) => ({ ...t, [h.nombre]: e.target.value }))}
              />
            </div>
          </div>
        ))}
        {err && <p className={s.error} role="alert">{err}</p>}
      </form>
    </Modal>
  )
}
