import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import s from './Flotante.module.css'

interface Props {
  /** Lo que se ve en el botón que lo abre. */
  boton: ReactNode
  /** Clase del botón. */
  className?: string
  /** Nombre del botón si lo que se ve no basta. */
  etiqueta?: string
  /** Nombre del panel para los lectores de pantalla. */
  titulo: string
  /** El contenido se monta al abrir: puede empezar con los datos de ese momento. */
  children: (cerrar: () => void) => ReactNode
}

/**
 * Panel que se abre bajo un botón, para elegir varias cosas sin salir de la página.
 * Se cierra al pulsar fuera o con Escape. En pantallas estrechas sale desde abajo.
 */
export default function Flotante({ boton, className, etiqueta, titulo, children }: Props) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    panel.current?.focus({ preventScroll: true })
    function fuera(e: MouseEvent) {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [abierto])

  // Si se sale por la derecha, se corre lo justo para que quepa.
  useLayoutEffect(() => {
    if (!abierto || !panel.current || getComputedStyle(panel.current).position === 'fixed') return
    const sobra = panel.current.getBoundingClientRect().right + 12 - document.documentElement.clientWidth
    if (sobra > 0) panel.current.style.marginLeft = `${-sobra}px`
  }, [abierto])

  function cerrar() {
    setAbierto(false)
    disparador.current?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={caja}
      className={s.caja}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return
        e.stopPropagation()
        cerrar()
      }}
    >
      <button
        ref={disparador}
        type="button"
        className={className}
        aria-label={etiqueta}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
      >
        {boton}
      </button>
      {abierto && (
        <>
          <div className={s.fondo} onClick={cerrar} aria-hidden="true" />
          <div ref={panel} className={s.panel} role="dialog" aria-label={titulo} tabIndex={-1}>
            {children(cerrar)}
          </div>
        </>
      )}
    </div>
  )
}
