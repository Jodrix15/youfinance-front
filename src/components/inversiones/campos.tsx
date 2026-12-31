import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import MoneyInput from '@/components/ui/MoneyInput'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import s from '@/pages/Inversiones.module.css'

export type Fallo = { campo: string; texto: string } | null

/** Etiqueta, campo, ayuda y error. */
export function Campo({ id, etiqueta, ayuda, fallo, children }: {
  id: string
  etiqueta: string
  ayuda?: ReactNode
  fallo?: Fallo
  children: ReactNode
}) {
  return (
    <div className={s.field} style={{ marginBottom: 12 }}>
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {fallo?.campo === id && <div className={s.fieldError} role="alert">{fallo.texto}</div>}
      {ayuda && <div className={s.hint} style={{ marginTop: 5 }}>{ayuda}</div>}
    </div>
  )
}

type Texto = { id: string; valor: string; onValor: (v: string) => void; fallo: Fallo } & Omit<
  InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id'>

export function CampoDinero({ id, valor, onValor, fallo, ...resto }: Texto) {
  return (
    <MoneyInput id={id} step="any" min="0" placeholder="0,00" value={valor}
      aria-invalid={fallo?.campo === id} onChange={(e) => onValor(e.target.value)} {...resto} />
  )
}

export function CampoTexto({ id, valor, onValor, fallo, ...resto }: Texto) {
  return <input id={id} value={valor} aria-invalid={fallo?.campo === id} onChange={(e) => onValor(e.target.value)} {...resto} />
}

export const numerico = { type: 'number', inputMode: 'decimal', step: 'any', min: '0', placeholder: '0' } as const

/** Estado de una compra: si sale del efectivo de la cuenta y qué día fue. */
export function useDesdeEfectivo(inicial: boolean) {
  const [descontar, setDescontar] = useState(inicial)
  const [fecha, setFecha] = useState(hoyISO())
  return { descontar, setDescontar, fecha, setFecha }
}

export const fechaValida = (f: string) => f !== '' && f <= hoyISO()
export const FECHA_MAL = 'Indica una fecha que no sea futura.'

export function DesdeEfectivo({ cuenta, disponible, descontar, setDescontar }: {
  cuenta: string
  disponible: number
} & Pick<ReturnType<typeof useDesdeEfectivo>, 'descontar' | 'setDescontar'>) {
  return (
    <label className={s.check} style={{ marginBottom: 12 }}>
      <input type="checkbox" checked={descontar} onChange={(e) => setDescontar(e.target.checked)} />
      <span>
        Descontar del efectivo de {cuenta}
        <small>Hay {formatEur(disponible)}. Desmárcalo si solo estás registrando algo que ya tenías.</small>
      </span>
    </label>
  )
}
