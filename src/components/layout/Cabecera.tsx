import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useOutletContext } from 'react-router-dom'
import s from './Cabecera.module.css'

/** Sitios de la línea de arriba, que pinta AppShell. Null mientras no está montada. */
export interface HuecosCabecera {
  titulo: HTMLElement | null
  pestanas: HTMLElement | null
  acciones: HTMLElement | null
}

/**
 * Lo que cada página pone en la línea de arriba. `children` son sus botones, a la
 * derecha. El título solo hace falta donde no lo pone AppShell (fichas y detalles).
 */
export default function Cabecera({ titulo, pestanas, children }: {
  titulo?: ReactNode
  /** Un <nav> con las partes del menú. */
  pestanas?: ReactNode
  children?: ReactNode
}) {
  const huecos = useOutletContext<HuecosCabecera | undefined>()
  const h1 = titulo && <h1 className={s.titulo}>{titulo}</h1>
  // Fuera de AppShell (los tests de una página), en su sitio.
  if (!huecos) return <>{h1}{pestanas}{children}</>
  return (
    <>
      {h1 && huecos.titulo && createPortal(h1, huecos.titulo)}
      {pestanas && huecos.pestanas && createPortal(pestanas, huecos.pestanas)}
      {children && huecos.acciones && createPortal(children, huecos.acciones)}
    </>
  )
}
