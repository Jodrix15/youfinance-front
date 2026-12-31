import type { ReactNode } from 'react'
import { formatEur } from '@/lib/format'
import type { Hucha } from '@/types/api'
import Dibujo from './Dibujo'
import { ESTADO, cuando, porcentaje, type Vista } from './comun'
import s from './Huchas.module.css'

export function Estado({ de }: { de: Pick<Vista, 'estado'> }) {
  if (!de.estado) return null
  const e = ESTADO[de.estado]
  return <span className={s.estado} data-mal={e.mal || undefined}>{e.texto}</span>
}

export function Barra({ de }: { de: Vista }) {
  if (de.meta == null) return null
  const p = porcentaje(de)
  return (
    <span
      className={s.barra}
      data-mal={(de.estado && ESTADO[de.estado].mal) || undefined}
      role="progressbar"
      aria-label={`Avance de ${de.nombre}`}
      aria-valuenow={Math.floor(p)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: `${p}%` }} />
    </span>
  )
}

export const Cifra = ({ de }: { de: Vista }) => (
  <span className={s.cifra}>
    <b>{formatEur(Number(de.avance))}</b>
    <small>{de.meta != null ? `${Math.floor(porcentaje(de))} % de ${formatEur(Number(de.meta))}` : 'guardados'}</small>
  </span>
)

/** Una hucha en una lista: dibujo, cómo va, cifra y barra. `lado` sustituye a la cifra. */
export default function FilaHucha({ de, cuenta, lado }: { de: Vista & Partial<Hucha>; cuenta?: string; lado?: ReactNode }) {
  const gastado = !de.bajaAlGastar && Number(de.gastado ?? 0) > 0 ? ` · ${formatEur(Number(de.gastado))} ya gastados` : ''
  return (
    <>
      <Dibujo imagen={de.imagen} />
      <span className={s.que}>
        <span className={s.quien}>
          <b>{de.nombre || 'Sin nombre'}</b>
          {cuenta && <small>{cuenta}</small>}
        </span>
        <span className={s.como}>
          <Estado de={de} />
          <small>{cuando(de)}{gastado}</small>
        </span>
      </span>
      {lado ?? <Cifra de={de} />}
      <Barra de={de} />
    </>
  )
}
