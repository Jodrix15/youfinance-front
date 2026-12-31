import type { SelectOption } from '@/components/ui/Select'
import type { CategoriaResponse } from '@/types/api'

type Datos = Pick<CategoriaResponse, 'color'> & Partial<Pick<CategoriaResponse, 'icono' | 'grupoNombre'>>

/** Color, icono y grupo de cada categoría para un desplegable. Conserva el orden que traen. */
export function opcionesCategoria<C extends Datos>(
  categorias: C[],
  valor: (c: C) => string,
  texto: (c: C) => string,
  /** Título de las que no tienen grupo, y prefijo del de las demás. */
  tipo?: string,
): SelectOption<string>[] {
  const hayGrupos = categorias.some((c) => c.grupoNombre)
  return categorias.map((c) => ({
    value: valor(c),
    label: texto(c),
    color: c.color,
    icono: c.icono,
    grupo: tipo
      ? [tipo, c.grupoNombre].filter(Boolean).join(' · ')
      : hayGrupos
        ? (c.grupoNombre ?? 'Sin grupo')
        : undefined,
  }))
}
