import { useEffect, useRef, useState, type ReactNode } from 'react'
import s from './Cartera.module.css'

export interface OpcionMenu<T extends string> {
  value: T
  label: string
  detalle?: string
  /** Trazo de un icono de 16 × 16. */
  icono?: string
}

export const Trazo = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" className={s.trazo} aria-hidden="true">
    <path d={d} />
  </svg>
)

/** Botón que abre un recuadro debajo. Se cierra con Escape o al pulsar fuera. */
export default function Desplegable({
  boton,
  icono,
  ariaLabel,
  onAbrir,
  children,
}: {
  boton: string
  icono?: string
  ariaLabel?: string
  onAbrir?: () => void
  children: (cerrar: () => void) => ReactNode
}) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const pulsador = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  function cerrar() {
    setAbierto(false)
    pulsador.current?.focus()
  }

  return (
    <div
      ref={caja}
      className={s.desplegable}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return
        e.preventDefault()
        cerrar()
      }}
    >
      <button
        ref={pulsador}
        type="button"
        className={s.suave}
        aria-expanded={abierto}
        aria-label={ariaLabel && (boton ? `${ariaLabel}: ${boton}` : ariaLabel)}
        onClick={() => {
          if (!abierto) onAbrir?.()
          setAbierto(!abierto)
        }}
      >
        {icono && <Trazo d={icono} />}
        {boton}
      </button>
      {abierto && (
        <div className={s.recuadro} role="group" aria-label={ariaLabel ?? boton}>
          {children(cerrar)}
        </div>
      )}
    </div>
  )
}

/** Desplegable para elegir una opción. */
export function Menu<T extends string>({
  opciones,
  valor,
  onChange,
  ariaLabel,
  icono,
}: {
  opciones: OpcionMenu<T>[]
  valor: T
  onChange: (v: T) => void
  ariaLabel: string
  icono?: string
}) {
  const actual = opciones.find((o) => o.value === valor) ?? opciones[0]
  return (
    <Desplegable boton={actual.label} icono={actual.icono ?? icono} ariaLabel={ariaLabel}>
      {(cerrar) =>
        opciones.map((o) => (
          <button
            key={o.value}
            type="button"
            className={s.opcion}
            aria-pressed={o.value === valor}
            onClick={() => {
              onChange(o.value)
              cerrar()
            }}
          >
            {o.icono && <Trazo d={o.icono} />}
            <span>
              {o.label}
              {o.detalle && <small>{o.detalle}</small>}
            </span>
          </button>
        ))
      }
    </Desplegable>
  )
}
