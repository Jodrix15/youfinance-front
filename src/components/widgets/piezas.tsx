import { useLayoutEffect, useRef, useState, type CSSProperties, type Key, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { DonutChart } from '@/components/ui/DonutChart'
import IconoCategoria from '@/components/ui/IconoCategoria'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { formatEur, formatPct } from '@/lib/format'
import { ICONOS } from '@/lib/iconosCategoria'
import s from './Widgets.module.css'

/** La cifra que se mira primero, con su explicación al lado. */
export const Cifra = ({ valor, children }: { valor: number | null | undefined; children?: ReactNode }) => (
  <div className={s.cifra}>
    <b>{formatEur(valor)}</b>
    <span>{children}</span>
  </div>
)

/** «+12 €» o «−12 €», en verde o en rojo. `alReves`: subir es lo malo (deuda, gasto). */
export function ConSigno({ valor, alReves, centimos = true, children }: {
  valor: number
  alReves?: boolean
  centimos?: boolean
  children?: ReactNode
}) {
  const v = centimos ? valor : Math.round(valor)
  const clase = v === 0 ? undefined : v > 0 !== !!alReves ? s.sube : s.baja
  return (
    <strong className={clase}>
      {v > 0 ? '+' : v < 0 ? '−' : ''}{formatEur(Math.abs(v), centimos)}{children}
    </strong>
  )
}

/** «+1,8 %» o «−0,6 %». */
export const pctConSigno = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatPct(Math.abs(v))}`

/** ‹ diciembre 2026 › */
export function Pasos({ texto, que, onPaso }: { texto: string; que: 'Mes' | 'Año'; onPaso: (n: 1 | -1) => void }) {
  return (
    <div className={s.pasos}>
      <button type="button" aria-label={`${que} anterior`} onClick={() => onPaso(-1)}>‹</button>
      <span aria-live="polite">{texto}</span>
      <button type="button" aria-label={`${que} siguiente`} onClick={() => onPaso(1)}>›</button>
    </div>
  )
}

const GRIS = '#6e7681'

/** Icono en un cuadro de su color. `si` es el que sale si no hay uno puesto. */
export function Icono({ icono, color, si = 'receipt' }: { icono?: string | null; color?: string | null; si?: string }) {
  const c = color ?? GRIS
  return (
    <span className={s.icono} style={{ '--c': c } as CSSProperties}>
      <IconoCategoria icono={icono && ICONOS[icono] ? icono : si} color={c} punto="" />
    </span>
  )
}

export const Pie = ({ children, enlace }: { children?: ReactNode; enlace: { a: string; texto: string } }) => (
  <div className={s.pie}>
    <span>{children}</span>
    <Link to={enlace.a} className={s.enlace}>{enlace.texto}</Link>
  </div>
)

/** Filas que se ven como mucho cuando los widgets van uno debajo de otro. */
const MAX_EN_PILA = 6

/**
 * Lista que no se corta a medias: enseña las filas que caben enteras y el enlace
 * del pie dice cuántas faltan.
 */
export function Lista<T>({ de, alto, clave, fila, pie, enlace }: {
  de: T[]
  /** Alto de cada fila, en píxeles. */
  alto: number
  clave: (x: T) => Key
  fila: (x: T) => ReactNode
  pie?: ReactNode
  enlace: { a: string; texto: string }
}) {
  const ref = useRef<HTMLUListElement>(null)
  const apilada = useIsMobile()
  const [caben, setCaben] = useState(Infinity)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || apilada) return
    // Sin medida (aún no se ha pintado) no se quita ninguna.
    const medir = () => setCaben(el.clientHeight ? Math.max(1, Math.floor((el.clientHeight + 1) / alto)) : Infinity)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [alto, apilada])
  const n = apilada ? MAX_EN_PILA : caben
  const faltan = de.length - n
  return (
    <>
      <ul ref={ref} className={s.lista}>
        {de.slice(0, n).map((x) => (
          <li key={clave(x)} className={s.fila} style={{ height: alto }}>{fila(x)}</li>
        ))}
      </ul>
      <Pie enlace={faltan > 0 ? { ...enlace, texto: `Ver ${faltan} más` } : enlace}>{pie}</Pie>
    </>
  )
}

export interface Parte {
  nombre: string
  valor: number
  color: string
  a?: string
  /** Lo que cambia frente a otra época; sin él no sale la columna. */
  cambio?: number
}

/** Tarta con el total en el centro y la lista de partes al lado. */
export function Tarta({ partes, total, debajo, centimos = false }: {
  partes: Parte[]
  total: number
  /** Lo que se lee bajo el total. */
  debajo: string
  centimos?: boolean
}) {
  const conCambio = partes.some((p) => p.cambio !== undefined)
  const pct = (v: number) => (total ? (v / total) * 100 : null)
  return (
    <div className={s.tarta}>
      <div className={s.rosco}>
        <DonutChart
          fina
          legend={false}
          labels={partes.map((p) => p.nombre)}
          values={partes.map((p) => p.valor)}
          colors={partes.map((p) => p.color)}
          tooltipLabel={(c) => ` ${formatEur(Number(c.parsed))} · ${formatPct(pct(Number(c.parsed)))}`}
        />
        <div><b>{formatEur(total, centimos)}</b><small>{debajo}</small></div>
      </div>
      <ul className={`${s.partes} ${conCambio ? s.conCambio : ''}`}>
        {partes.map((p) => {
          const c = Math.round(p.cambio ?? 0)
          const contenido = (
            <>
              <span><i style={{ background: p.color }} />{p.nombre}</span>
              <b>{formatEur(p.valor)}</b>
              <em>{conCambio ? `${Math.round(pct(p.valor) ?? 0)} %` : formatPct(pct(p.valor))}</em>
              {conCambio && (
                <span className={c === 0 ? s.igual : c > 0 ? s.baja : s.sube}>
                  {c === 0 ? '=' : `${c > 0 ? '+' : '−'}${formatEur(Math.abs(c), false)}`}
                </span>
              )}
            </>
          )
          return (
            <li key={p.nombre}>
              {p.a
                ? <Link to={p.a} className={s.parte} title={p.nombre}>{contenido}</Link>
                : <div className={s.parte} title={p.nombre}>{contenido}</div>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Panel por encima del dashboard, a la derecha. Va en el cuerpo de la página:
 * dentro de un widget, que se mueve con `transform`, no quedaría fijo.
 */
export const Encima = ({ children }: { children: ReactNode }) =>
  createPortal(<div className={s.encima}>{children}</div>, document.body)
