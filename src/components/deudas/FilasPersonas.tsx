import MoneyInput from '@/components/ui/MoneyInput'
import { formatEur } from '@/lib/format'
import { sumar } from './comun'
import { personaVacia, type Persona } from './prestamos'
import f from '@/pages/Deudas.module.css'
import s from './Deudas.module.css'

interface Props {
  personas: Persona[]
  /** Importe del gasto que se reparte. */
  total: number
  onChange: (p: Persona[]) => void
  error?: string | null
}

/** Quién debe parte de un gasto y cuánto. */
export default function FilasPersonas({ personas, total, onChange, error }: Props) {
  const cambiar = (clave: number, cambios: Partial<Persona>) =>
    onChange(personas.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))
  const aTodas = (importe: number) => onChange(personas.map((p) => ({ ...p, importe: importe ? String(importe) : '' })))
  return (
    <div>
      {personas.map((p, i) => (
        <div key={p.clave} className={`${f.field} ${s.persona}`}>
          <input
            type="text"
            maxLength={80}
            placeholder="Nombre"
            aria-label={`Persona ${i + 1}`}
            data-autofocus={i === 0 || undefined}
            value={p.quien}
            onChange={(e) => cambiar(p.clave, { quien: e.target.value })}
          />
          <MoneyInput
            step="0.01"
            min="0"
            placeholder="0,00"
            aria-label={`Importe de la persona ${i + 1}`}
            value={p.importe}
            onChange={(e) => cambiar(p.clave, { importe: e.target.value })}
          />
          <button
            type="button"
            className="icon-btn"
            aria-label={`Quitar la persona ${i + 1}`}
            title="Quitar"
            onClick={() => onChange(personas.length > 1 ? personas.filter((x) => x.clave !== p.clave) : [personaVacia()])}
          >
            ×
          </button>
        </div>
      ))}
      <div className={s.atajos}>
        <button type="button" className={s.suave} onClick={() => onChange([...personas, personaVacia(Math.max(...personas.map((p) => p.clave)) + 1)])}>
          + Otra persona
        </button>
        {/* Lo que sobra al redondear lo pone el usuario. */}
        <button type="button" className={s.suave} onClick={() => aTodas(Math.floor((total / (personas.length + 1)) * 100) / 100)}>
          A partes iguales contigo
        </button>
        {personas.length === 1 && <button type="button" className={s.suave} onClick={() => aTodas(total)}>Todo</button>}
      </div>
      {error && <p className={f.fieldError} role="alert">{error}</p>}
      <div className={s.tuyo}>
        <span>Cuenta como gasto tuyo</span>
        <b>{formatEur(total - sumar(personas, (p) => Number(p.importe) || 0))}</b>
      </div>
    </div>
  )
}
