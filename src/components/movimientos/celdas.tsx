import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import Select, { type SelectOption } from '@/components/ui/Select'
import s from './Movimientos.module.css'

interface CeldaTextoProps {
  /** Nombre del campo para lectores de pantalla: «Descripción de Mercado». */
  etiqueta: string
  tipo: 'text' | 'date' | 'number'
  valor: string
  /** Lo que se ve sin editar. */
  children: ReactNode
  className?: string
  /** false = no se puede guardar así; se sigue editando. */
  valido?: (v: string) => boolean
  onGuardar: (v: string) => void
}

/** Texto que al pulsarlo se convierte en campo. Enter o salir guarda; Escape deshace. */
export function CeldaTexto({
  etiqueta,
  tipo,
  valor,
  children,
  className = '',
  valido = () => true,
  onGuardar,
}: CeldaTextoProps) {
  const [texto, setTexto] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const botonRef = useRef<HTMLButtonElement>(null)
  const editando = texto !== null

  useEffect(() => {
    if (!editando) return
    const input = inputRef.current
    input?.focus({ preventScroll: true })
    if (tipo !== 'date') input?.select()
  }, [editando, tipo])

  function cerrar(conFoco: boolean) {
    setTexto(null)
    setError(false)
    if (conFoco) requestAnimationFrame(() => botonRef.current?.focus({ preventScroll: true }))
  }

  function guardar(conFoco: boolean) {
    if (texto === null) return
    if (!valido(texto)) {
      // Con Enter se avisa y se sigue; al salir del campo se deja como estaba.
      if (conFoco) setError(true)
      else cerrar(false)
      return
    }
    if (texto.trim() !== valor) onGuardar(texto.trim())
    cerrar(conFoco)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      guardar(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cerrar(true)
    }
  }

  if (!editando)
    return (
      <button
        ref={botonRef}
        type="button"
        className={`${s.celda} ${className}`}
        aria-label={`Cambiar ${etiqueta}`}
        onClick={() => setTexto(valor)}
      >
        {children}
      </button>
    )
  return (
    <input
      ref={inputRef}
      type={tipo}
      inputMode={tipo === 'number' ? 'decimal' : undefined}
      step={tipo === 'number' ? '0.01' : undefined}
      min={tipo === 'number' ? '0' : undefined}
      className={`${s.celdaInput} ${className}`}
      aria-label={etiqueta}
      aria-invalid={error || undefined}
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value)
        setError(false)
      }}
      onKeyDown={onKeyDown}
      onBlur={() => guardar(false)}
    />
  )
}

interface CeldaListaProps {
  etiqueta: string
  valor: string
  opciones: SelectOption<string>[]
  pie?: (texto: string) => SelectOption<string>[]
  children: ReactNode
  className?: string
  onElegir: (valor: string, texto: string) => void
}

/** Texto que al pulsarlo abre una lista con buscador: unas letras y Enter. */
export function CeldaLista({ etiqueta, valor, opciones, pie, children, className = '', onElegir }: CeldaListaProps) {
  const [editando, setEditando] = useState(false)
  const botonRef = useRef<HTMLButtonElement>(null)

  if (!editando)
    return (
      <button
        ref={botonRef}
        type="button"
        className={`${s.celda} ${className}`}
        aria-label={`Cambiar ${etiqueta}`}
        onClick={() => setEditando(true)}
      >
        {children}
      </button>
    )
  return (
    <Select
      className={s.celdaLista}
      value={valor}
      options={opciones}
      pie={pie}
      buscable
      abierto
      ariaLabel={etiqueta}
      onChange={(v, texto) => {
        if (v !== valor) onElegir(v, texto)
      }}
      onClose={() => {
        setEditando(false)
        // Solo si nadie más ha tomado el foco (al pulsar fuera, lo tiene lo pulsado).
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) botonRef.current?.focus({ preventScroll: true })
        })
      }}
    />
  )
}

/** Dato que no se cambia en la tabla. Lleva candado, dice por qué y abre el detalle. */
export function CeldaFija({ motivo, children, onClick, className = '' }: {
  motivo: string
  children: ReactNode
  onClick: () => void
  className?: string
}) {
  return (
    <button type="button" className={`${s.celda} ${s.fija} ${className}`} title={motivo} onClick={onClick}>
      {children}
      <svg className={s.candado} viewBox="0 0 16 16" role="img" aria-label={motivo}>
        <path d="M8 1a2 2 0 0 1 2 2v4H6V3a2 2 0 0 1 2-2m3 6V3a3 3 0 0 0-6 0v4a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2" />
      </svg>
    </button>
  )
}
