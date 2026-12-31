import { ICONOS } from '@/lib/iconosCategoria'

interface Props {
  icono?: string | null
  color?: string | null
  /** Clase del punto que sale cuando no hay icono. */
  punto: string
}

/** Icono de la categoría en su color; sin icono, un punto. Sin nada, no pinta nada. */
export default function IconoCategoria({ icono, color, punto }: Props) {
  const dibujo = icono ? ICONOS[icono] : undefined
  if (!dibujo) return color ? <span className={punto} style={{ background: color }} aria-hidden="true" /> : null
  return (
    <svg
      className="icono-categoria"
      viewBox="0 0 16 16"
      style={{ fill: color ?? 'currentColor' }}
      aria-hidden="true"
    >
      {dibujo.d.map((d, i) => (
        <path key={i} d={d} fillRule={dibujo.evenodd?.includes(i) ? 'evenodd' : undefined} />
      ))}
    </svg>
  )
}
