import type { CSSProperties, ReactNode } from 'react'
import { ICONO_TIPO, textoAvance, type Deuda } from './comun'
import s from './Deudas.module.css'

export function Dibujo({ trazo, color, grande }: { trazo: string; color: string; grande?: boolean }) {
  return (
    <span className={s.dibujo} data-grande={grande || undefined} style={{ '--c': color } as CSSProperties}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={trazo} /></svg>
    </span>
  )
}

export const DibujoDeuda = ({ deuda, grande }: { deuda: Deuda; grande?: boolean }) => (
  <Dibujo trazo={ICONO_TIPO[deuda.tipo ?? 'OTRO']} color={deuda.color} grande={grande} />
)

/** Barra con lo que va pagado y su porcentaje al lado. */
export function Avance({ pct, color }: { pct: number; color: string }) {
  return (
    <div className={s.avance}>
      <Pista pct={pct} color={color} />
      <span>{textoAvance(pct)}</span>
    </div>
  )
}

export const Pista = ({ pct, color }: { pct: number; color: string }) => (
  <div className={s.pista}><i style={{ width: `${pct}%`, background: color }} /></div>
)

export const Nada = () => <span className={s.nada}>—</span>

export const Linea = ({ nombre, children }: { nombre: string; children: ReactNode }) => (
  <div className={s.linea}><span>{nombre}</span><b>{children}</b></div>
)

/** Las dos primeras letras de una persona, con su color. */
export const Iniciales = ({ nombre, color, grande }: { nombre: string; color: string; grande?: boolean }) => (
  <span className={`${s.dibujo} ${s.iniciales}`} data-grande={grande || undefined} style={{ '--c': color } as CSSProperties} aria-hidden="true">
    {nombre.slice(0, 2)}
  </span>
)
