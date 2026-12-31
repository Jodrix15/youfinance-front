import { useState } from 'react'
import { ICONOS } from '@/lib/iconosCategoria'
import IconoCategoria from '@/components/ui/IconoCategoria'
import s from './CategoriasManager.module.css'

interface Props {
  value: string | null
  onChange: (icono: string | null) => void
  /** Color elegido para la categoría: se ve ya puesto. */
  color: string | null
}

/** Rejilla de iconos con buscador. */
export default function IconoPicker({ value, onChange, color }: Props) {
  const [texto, setTexto] = useState('')
  const limpio = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const claves = Object.keys(ICONOS).filter((k) => limpio(ICONOS[k].nombre).includes(limpio(texto.trim())))

  return (
    <div>
      <input
        className={s.input}
        type="search"
        placeholder="Buscar icono…"
        aria-label="Buscar icono"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        // Enter aquí no guarda la categoría.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
      <div className={s.iconos} role="group" aria-label="Icono de la categoría">
        <button type="button" className={s.icono} aria-pressed={value === null} onClick={() => onChange(null)}>
          Ninguno
        </button>
        {claves.map((k) => (
          <button
            key={k}
            type="button"
            className={s.icono}
            title={ICONOS[k].nombre}
            aria-label={ICONOS[k].nombre}
            aria-pressed={value === k}
            onClick={() => onChange(k)}
          >
            <IconoCategoria icono={k} color={color} punto="" />
          </button>
        ))}
      </div>
      {claves.length === 0 && <p className={s.vacio}>Ningún icono con ese nombre.</p>}
    </div>
  )
}
