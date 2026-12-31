import type { ReactNode } from 'react'
import Select from '@/components/ui/Select'
import Toggle from '@/components/ui/Toggle'
import { hoyISO } from '@/lib/fecha'
import s from './Huchas.module.css'

export function Campo({ id, label, nota, error, children }: { id?: string; label: string; nota?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div className={s.campo}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <div className={s.error} role="alert">{error}</div> : nota && <small>{nota}</small>}
    </div>
  )
}

/** Opción con interruptor y su explicación. */
export function Opcion({ titulo, detalle, valor, onChange, disabled, icono }: {
  titulo: string
  detalle?: ReactNode
  valor: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  icono?: ReactNode
}) {
  return (
    <div className={s.interruptor}>
      {icono}
      <span><b>{titulo}</b>{detalle && <small>{detalle}</small>}</span>
      <Toggle checked={valor} onChange={onChange} ariaLabel={titulo} disabled={disabled} />
    </div>
  )
}

const MESES = Array.from({ length: 12 }, (_, i) => {
  const n = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date(2026, i, 1))
  return { value: String(i + 1).padStart(2, '0'), label: n.charAt(0).toUpperCase() + n.slice(1) }
})

/** Mes y año por separado; vacíos los dos es «sin fecha». */
export function CampoFechaMeta({ mes, anio, onChange, error }: {
  mes: string
  anio: string
  onChange: (v: { mes?: string; anio?: string }) => void
  error?: string
}) {
  const este = Number(hoyISO().slice(0, 4))
  const anios = Array.from({ length: 16 }, (_, i) => String(este + i))
  if (anio && !anios.includes(anio)) anios.unshift(anio)
  return (
    <Campo label="Fecha (opcional)" error={error}>
      <div className={s.dos}>
        <Select value={mes} options={[{ value: '', label: 'Mes' }, ...MESES]} onChange={(v) => onChange({ mes: v })} ariaLabel="Mes" invalid={!!error} />
        <Select value={anio} options={[{ value: '', label: 'Año' }, ...anios.map((a) => ({ value: a, label: a }))]} onChange={(v) => onChange({ anio: v })} ariaLabel="Año" invalid={!!error} />
      </div>
    </Campo>
  )
}

export const BajaAlGastar = ({ valor, onChange }: { valor: boolean; onChange: (v: boolean) => void }) => (
  <Opcion
    titulo="Al gastar, baja el avance"
    detalle="Actívalo si la vas a rellenar, como un fondo de emergencia. En un viaje, mejor no."
    valor={valor}
    onChange={onChange}
  />
)

export const IconoCuenta = () => (
  <span className={s.iconoCuenta} aria-hidden="true">
    <svg viewBox="0 0 16 16"><path d="M2 5.500h12v7.500H2zM2 5.500 8 2.500l6 3M5 8v2.500M8 8v2.500M11 8v2.500" /></svg>
  </span>
)

/** Datos de una hucha tal como se escriben. */
export interface Escrito { nombre: string; meta: string; mes: string; anio: string }

/** Lo que falla en el nombre, la meta o la fecha. */
export function fallo(e: Escrito, meta: number | null): { campo: 'nombre' | 'meta' | 'fecha'; msg: string } | null {
  if (!e.nombre.trim()) return { campo: 'nombre', msg: 'Escribe un nombre.' }
  if (meta != null && !(meta > 0)) return { campo: 'meta', msg: 'La meta debe ser mayor que 0.' }
  if (!e.mes !== !e.anio) return { campo: 'fecha', msg: 'Elige el mes y el año, o ninguno.' }
  if (e.mes && meta == null) return { campo: 'meta', msg: 'Con fecha hace falta una meta.' }
  return null
}
