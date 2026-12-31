import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import IconoCategoria from './IconoCategoria'
import s from './Select.module.css'

export interface SelectOption<T extends string> {
  value: T
  label: string
  /** Punto de color delante del texto (categorías). */
  color?: string | null
  /** Clave de lib/iconosCategoria: sustituye al punto. */
  icono?: string | null
  /** Las opciones seguidas del mismo grupo salen bajo su título. */
  grupo?: string
}

interface SelectProps<T extends string> {
  value: T
  options: SelectOption<T>[]
  /** `texto` es lo escrito en el buscador al elegir; vacío si no hay buscador. */
  onChange: (value: T, texto: string) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  id?: string
  ariaLabel?: string
  className?: string
  /** Añade un buscador: se escriben unas letras y Enter elige la primera. */
  buscable?: boolean
  /** Opciones fijas al final de la lista, según lo escrito (p. ej. «Crear…»). */
  pie?: (texto: string) => SelectOption<T>[]
  /** Empieza desplegado (edición dentro de una tabla). */
  abierto?: boolean
  onClose?: () => void
}

const sinAcentos = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Las que contienen el texto; primero las que empiezan por él. */
function filtrar<T extends string>(options: SelectOption<T>[], texto: string): SelectOption<T>[] {
  const t = sinAcentos(texto)
  if (!t) return options
  const con = options.filter((o) => o.value !== '' && sinAcentos(o.label).includes(t))
  const empieza = (o: SelectOption<T>) => sinAcentos(o.label).startsWith(t)
  return [...con.filter(empieza), ...con.filter((o) => !empieza(o))]
}

/**
 * Desplegable temático (reemplaza al <select> nativo, que en tema oscuro pinta
 * el panel de opciones con estilos del sistema operativo). Soporta teclado
 * (flechas, Enter, Escape) y cierre al hacer clic fuera.
 */
export default function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder = 'Selecciona…',
  disabled = false,
  invalid = false,
  id,
  ariaLabel,
  className,
  buscable = false,
  pie,
  abierto = false,
  onClose,
}: SelectProps<T>) {
  const [open, setOpenState] = useState(abierto)
  const [texto, setTexto] = useState('')
  const [active, setActive] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const buscadorRef = useRef<HTMLInputElement>(null)
  const [enModal, setEnModal] = useState<CSSProperties>()
  const autoId = useId()
  const fieldId = id ?? autoId

  const selected = options.find((o) => o.value === value)
  const lista = buscable
    ? [...filtrar(options, texto), ...(pie?.(texto.trim()) ?? [])]
    : options

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  function setOpen(v: boolean) {
    if (v) setTexto('')
    setOpenState(v)
    if (!v) onCloseRef.current?.()
  }

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  // Dentro de un modal el panel se saca del flujo (position: fixed): el cuerpo
  // del modal tiene scroll propio y lo cortaría. Se abre hacia arriba si debajo
  // no cabe y arriba hay más sitio. Con buscador va siempre así: se usa en tablas,
  // donde la última fila no tendría sitio debajo.
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!open || !wrap || (!buscable && !wrap.closest('[role="dialog"]'))) return
    function colocar() {
      const r = wrap!.getBoundingClientRect()
      const abajo = window.innerHeight - r.bottom - 12
      const arriba = r.top - 12
      const subir = abajo < 200 && arriba > abajo
      setEnModal({
        position: 'fixed',
        left: r.left,
        right: 'auto',
        width: buscable ? Math.max(r.width, Math.min(240, window.innerWidth - r.left - 12)) : r.width,
        top: subir ? 'auto' : r.bottom + 6,
        bottom: subir ? window.innerHeight - r.top + 6 : 'auto',
        maxHeight: Math.min(buscable ? 300 : 260, subir ? arriba : abajo),
        // Por encima de las cabeceras fijas de la página.
        zIndex: 200,
      })
    }
    colocar()
    window.addEventListener('scroll', colocar, true)
    window.addEventListener('resize', colocar)
    return () => {
      window.removeEventListener('scroll', colocar, true)
      window.removeEventListener('resize', colocar)
    }
  }, [open, buscable])

  // El foco pasa al buscador, menos en pantallas táctiles: ahí saldría el teclado
  // y taparía la lista.
  useEffect(() => {
    if (open && buscable && !window.matchMedia('(pointer: coarse)').matches)
      buscadorRef.current?.focus({ preventScroll: true })
  }, [open, buscable])

  useEffect(() => {
    if (open) setActive(options.findIndex((o) => o.value === value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function choose(v: T) {
    onChange(v, texto.trim())
    if (buscable) triggerRef.current?.focus({ preventScroll: true })
    setOpen(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (disabled) return
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        if (!open) setOpen(true)
        else setActive((i) => Math.min(lista.length - 1, i + 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        if (!open) setOpen(true)
        else setActive((i) => Math.max(0, i - 1))
        break
      case 'Enter':
      case ' ':
        // En el buscador, el espacio es una letra más.
        if (e.key === ' ' && e.target === buscadorRef.current) return
        e.preventDefault()
        if (!open) setOpen(true)
        else if (lista[active]) choose(lista[active].value)
        break
      case 'Escape':
        if (!open) return
        // Cierra solo la lista, no el panel que la contiene.
        e.preventDefault()
        if (buscable) triggerRef.current?.focus({ preventScroll: true })
        setOpen(false)
        break
      case 'Tab':
        if (open) setOpen(false)
        break
    }
  }

  return (
    <div className={`${s.wrap} ${className ?? ''}`} ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        id={fieldId}
        className={s.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen(!open)}
        onKeyDown={onKeyDown}
      >
        <span className={selected ? s.value : s.placeholder}>
          {selected && <IconoCategoria icono={selected.icono} color={selected.color} punto={s.punto} />}
          {selected ? selected.label : placeholder}
        </span>
        <svg
          className={`${s.chevron} ${open ? s.chevronOpen : ''}`}
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="M3.204 5h9.592L8 10.481zm-.753.659 4.796 5.48a1 1 0 0 0 1.506 0l4.796-5.48c.566-.647.106-1.659-.753-1.659H3.204a1 1 0 0 0-.753 1.659" />
        </svg>
      </button>

      {open && (
        <ul className={s.panel} style={enModal} role="listbox">
          {buscable && (
            <li role="presentation" className={s.buscador}>
              <input
                ref={buscadorRef}
                type="text"
                placeholder="Buscar…"
                aria-label={`Buscar ${ariaLabel?.toLowerCase() ?? ''}`.trim()}
                autoComplete="off"
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onKeyDown}
              />
            </li>
          )}
          {lista.length === 0 && (
            <li role="presentation" className={s.vacio}>
              Nada con «{texto.trim()}»
            </li>
          )}
          {lista.map((o, i) => (
            <Fragment key={o.value}>
              {/* Al buscar, el orden ya no es el de los grupos. */}
              {o.grupo && !texto.trim() && o.grupo !== lista[i - 1]?.grupo && (
                <li role="presentation" className={s.grupo}>
                  {o.grupo}
                </li>
              )}
              <li
                role="option"
                aria-selected={o.value === value}
                className={`${s.option} ${o.value === value ? s.selected : ''} ${
                  i === active ? s.active : ''
                }`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(o.value)
                }}
              >
                <IconoCategoria icono={o.icono} color={o.color} punto={s.punto} />
                <span className={s.optionLabel}>{o.label}</span>
                {o.value === value && (
                  <svg className={s.check} viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l3.052 3.093 5.4-6.425z" />
                  </svg>
                )}
              </li>
            </Fragment>
          ))}
        </ul>
      )}
    </div>
  )
}
