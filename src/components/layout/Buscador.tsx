import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Modal from '@/components/ui/Modal'
import { useCategorias, useCuentas } from '@/hooks/useFinance'
import { alternarImportes, useImportesOcultos } from '@/lib/privacidad'
import s from './Buscador.module.css'

interface Resultado {
  clave: string
  texto: string
  /** Qué es: pantalla, cuenta, categoría o acción. */
  clase: string
  hacer: () => void
}

const sinAcentos = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const PANTALLAS: [string, string][] = [
  ['/', 'nav.dashboard'],
  ['/movimientos', 'nav.movimientos'],
  ['/cuentas', 'nav.cuentas'],
  ['/huchas', 'nav.huchas'],
  ['/ingresos', 'nav.ingresos'],
  ['/recurrentes', 'nav.recurrentes'],
  ['/recurrentes/suscripciones', 'nav.suscripciones'],
  ['/recurrentes/calendario', 'nav.calendario'],
  ['/deudas', 'nav.deudas'],
  ['/inversiones', 'nav.inversiones'],
  ['/presupuestos', 'nav.presupuestos'],
  ['/trofeos', 'nav.trofeos'],
  ['/ajustes', 'menu.settings'],
]

interface Props {
  onNuevoMovimiento: () => void
  onClose: () => void
}

/** Ir a cualquier sitio escribiendo unas letras (Ctrl+K). */
export default function Buscador({ onNuevoMovimiento, onClose }: Props) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const ocultos = useImportesOcultos()
  const { data: cuentas } = useCuentas()
  const { data: categorias } = useCategorias()
  const [texto, setTexto] = useState('')
  const [activo, setActivo] = useState(0)
  const listaId = useId()
  const listaRef = useRef<HTMLUListElement>(null)

  const ir = (ruta: string) => () => navigate(ruta)
  const todo: Resultado[] = [
    { clave: 'nuevo', texto: t('menu.addMovement'), clase: 'Acción', hacer: onNuevoMovimiento },
    {
      clave: 'ocultar',
      texto: t(ocultos ? 'menu.showAmounts' : 'menu.hideAmounts'),
      clase: 'Acción',
      hacer: alternarImportes,
    },
    ...PANTALLAS.map(([ruta, clave]) => ({ clave: ruta, texto: t(clave), clase: 'Pantalla', hacer: ir(ruta) })),
    ...(cuentas ?? []).map((c) => ({
      clave: `cuenta-${c.id}`,
      texto: c.nombreCuenta,
      clase: 'Cuenta',
      hacer: ir(`/movimientos?cuenta=${c.id}`),
    })),
    ...(categorias ?? []).map((c) => ({
      clave: `categoria-${c.id}`,
      texto: c.nombre,
      clase: 'Categoría',
      hacer: ir(`/categorias/${c.id}`),
    })),
  ]

  const q = sinAcentos(texto)
  const empieza = (r: Resultado) => sinAcentos(r.texto).startsWith(q)
  const encontrados = todo.filter((r) => sinAcentos(r.texto).includes(q))
  // Sin escribir nada, solo acciones y pantallas: las categorías pueden ser muchas.
  const resultados: Resultado[] = q
    ? [
        ...encontrados.filter(empieza),
        ...encontrados.filter((r) => !empieza(r)),
        {
          clave: 'movimientos',
          texto: `Buscar «${texto.trim()}» en los movimientos`,
          clase: 'Movimientos',
          hacer: ir(`/movimientos?q=${encodeURIComponent(texto.trim())}`),
        },
      ]
    : todo.filter((r) => r.clase === 'Acción' || r.clase === 'Pantalla')

  // Sin esperar al foco que pone la ventana: tras Ctrl+K se escribe sin pausa.
  const campoRef = useRef<HTMLInputElement>(null)
  useEffect(() => campoRef.current?.focus(), [])

  useEffect(() => {
    listaRef.current?.children[activo]?.scrollIntoView?.({ block: 'nearest' })
  }, [activo])

  function elegir(r?: Resultado) {
    if (!r) return
    // Primero se cierra: al desmontarse devuelve el foco, y no debe quitárselo a lo que se abra.
    onClose()
    r.hacer()
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const paso = e.key === 'ArrowDown' ? 1 : -1
      setActivo((a) => (a + paso + resultados.length) % resultados.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      elegir(resultados[activo])
    }
  }

  return (
    <Modal open onClose={onClose} maxWidth={520} title={t('menu.search')}>
      <input
        ref={campoRef}
        data-autofocus
        className={s.campo}
        type="text"
        role="combobox"
        aria-expanded
        aria-controls={listaId}
        aria-activedescendant={`${listaId}-${activo}`}
        aria-label="Ir a una pantalla, cuenta o categoría"
        placeholder="Pantalla, cuenta, categoría o movimiento…"
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          setActivo(0)
        }}
        onKeyDown={onKeyDown}
      />
      <ul ref={listaRef} id={listaId} role="listbox" aria-label="Resultados" className={s.lista}>
        {resultados.map((r, i) => (
          <li
            key={r.clave}
            id={`${listaId}-${i}`}
            role="option"
            aria-selected={i === activo}
            className={s.fila}
            onMouseMove={() => setActivo(i)}
            onClick={() => elegir(r)}
          >
            <span>{r.texto}</span>
            <small>{r.clase}</small>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
