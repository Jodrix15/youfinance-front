import { formatEur } from '@/lib/format'
import type { CategoriaResponse, CuentaResponse } from '@/types/api'
import { SIN_FILTROS, TIPO_PLURAL, type Filtros } from './filtros'
import s from './Filtros.module.css'

/** A partir de aquí se juntan en una sola, para que no llenen la pantalla. */
const MAX_SUELTAS = 3

interface Props {
  filtros: Filtros
  categorias: CategoriaResponse[]
  cuentas: CuentaResponse[]
  onCambiar: (f: Filtros) => void
}

/** Lo que se está filtrando, cada cosa con su botón para quitarla. */
export default function FiltrosActivos({ filtros: f, categorias, cuentas, onCambiar }: Props) {
  function fichas<T>(valores: T[], nombre: (v: T) => string, varias: string, quitar: (quedan: T[]) => Filtros) {
    if (valores.length > MAX_SUELTAS)
      return [{ texto: `${valores.length} ${varias}`, detalle: valores.map(nombre).join(', '), sin: quitar([]) }]
    return valores.map((v) => ({ texto: nombre(v), detalle: undefined, sin: quitar(valores.filter((x) => x !== v)) }))
  }

  const euros = (v: string) => formatEur(Number(v))
  const importe =
    f.min && f.max ? `De ${euros(f.min)} a ${euros(f.max)}` : f.min ? `Desde ${euros(f.min)}` : `Hasta ${euros(f.max)}`
  const todas = [
    ...fichas(f.cuentas, (id) => cuentas.find((c) => c.id === id)?.nombreCuenta ?? 'Cuenta', 'cuentas', (x) => ({ ...f, cuentas: x })),
    ...fichas(f.categorias, (id) => categorias.find((c) => c.id === id)?.nombre ?? 'Categoría', 'categorías', (x) => ({ ...f, categorias: x })),
    ...fichas(f.tipos, (t) => TIPO_PLURAL[t], 'tipos', (x) => ({ ...f, tipos: x })),
    ...(f.min || f.max ? [{ texto: importe, detalle: undefined, sin: { ...f, min: '', max: '' } }] : []),
  ]
  if (todas.length === 0) return null

  return (
    <div className={s.activos} role="group" aria-label="Filtros activos">
      {todas.map((x) => (
        <span key={x.texto} className={s.ficha} title={x.detalle}>
          <span>{x.texto}</span>
          <button type="button" aria-label={`Quitar el filtro ${x.texto}`} onClick={() => onCambiar(x.sin)}>
            ×
          </button>
        </span>
      ))}
      {todas.length > 1 && (
        <button type="button" className={s.enlace} onClick={() => onCambiar(SIN_FILTROS)}>
          Quitar todos
        </button>
      )}
    </div>
  )
}
