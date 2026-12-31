import { useState, type FormEvent } from 'react'
import { importeDe } from '@/components/huchas/comun'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { useCrearHuchas } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import s from '@/components/huchas/Huchas.module.css'

const FORM_ID = 'form-huchas-del-archivo'

interface Props {
  cuentaId: number
  libre: number
  /** `parecida`: ya hay una con un nombre parecido, así que no se marca sola. */
  huchas: { nombre: string; parecida?: string }[]
  onClose: () => void
}

/** Crea las huchas que salen en un CSV y no existen en la cuenta. */
export default function CrearHuchasModal({ cuentaId, libre, huchas, onClose }: Props) {
  const [marcadas, setMarcadas] = useState(() => new Set(huchas.filter((h) => !h.parecida).map((h) => h.nombre)))
  const [tenian, setTenian] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const crear = useCrearHuchas()
  const elegidas = huchas.filter((h) => marcadas.has(h.nombre))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const nuevas = elegidas.map((h) => ({ nombre: h.nombre, guardado: importeDe(tenian[h.nombre] ?? '') ?? 0 }))
    if (nuevas.some((n) => Number.isNaN(n.guardado))) return setErr('Revisa los importes.')
    if (nuevas.reduce((t, n) => t + n.guardado, 0) > libre + 0.004) return setErr(`En la cuenta solo hay ${formatEur(libre)} libres.`)
    try {
      await crear.mutateAsync(
        nuevas.map((n) => ({
          ...n, cuentaId, imagen: 'otra', meta: null, fechaMeta: null, aportacionMes: null,
          bajaAlGastar: false, faltaEnElSaldo: false, todaLaCuenta: false,
        })),
      )
      notifyOk(nuevas.length === 1 ? 'Hucha creada' : `${nuevas.length} huchas creadas`)
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={480}
      title="Crear las huchas del archivo"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={crear.isPending || elegidas.length === 0}>
            Crear {elegidas.length}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <p className={s.nota}>
          Pon lo que ya tenían antes de los movimientos de este archivo. Sale de lo libre de la cuenta: el saldo no cambia.
          La imagen y la meta se ponen después, en Huchas.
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
