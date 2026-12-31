import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useOrdenarCategorias } from '@/hooks/useFinance'
import IconButton from '@/components/ui/IconButton'
import IconoCategoria from '@/components/ui/IconoCategoria'
import { PALETTE } from '@/lib/chartSetup'
import { notifyError } from '@/lib/notify'
import type { CategoriaResponse, GrupoCategoria, TipoMovimiento, UsoCategoria } from '@/types/api'
import { mover, useArrastre, type Pieza, type Seccion } from './useArrastre'
import s from './CategoriasManager.module.css'

interface Props {
  tipo: TipoMovimiento
  titulo: string
  categorias: CategoriaResponse[]
  grupos: GrupoCategoria[]
  /** Sin datos todavía, no se enseña ningún número. */
  usos?: Map<number, UsoCategoria>
  etiqueta: (c: CategoriaResponse) => ReactNode
  onNueva: (grupoId: number | null) => void
  onEditar: (c: CategoriaResponse) => void
  onEliminar: (c: CategoriaResponse) => void
  onNuevoGrupo: () => void
  onEditarGrupo: (g: GrupoCategoria) => void
  onEliminarGrupo: (g: GrupoCategoria, cuantas: number) => void
}

/** Las categorías de un tipo, por grupos. Se ordenan arrastrando o con las flechas del teclado. */
export default function ListaCategorias({ tipo, titulo, categorias, grupos, usos, etiqueta, ...p }: Props) {
  const ordenar = useOrdenarCategorias()
  const porId = useMemo(() => new Map(categorias.map((c, idx) => [c.id, { c, idx }])), [categorias])
  const secciones = useMemo<Seccion[]>(
    () =>
      [...grupos.map((g) => g.id), null].map((grupoId) => ({
        grupoId,
        categorias: categorias.filter((c) => c.grupoId === grupoId).map((c) => c.id),
      })),
    [categorias, grupos],
  )
  const guardar = (nuevas: Seccion[]) =>
    ordenar.mutate({ tipo, grupos: nuevas }, { onError: (err) => notifyError(err) })
  const { raiz, empezar, orden, arrastrando } = useArrastre(secciones, guardar)

  // Al cambiar de grupo la fila se crea de nuevo y perdería el foco del teclado.
  const enfocar = useRef<string | null>(null)
  const [aviso, setAviso] = useState('')
  useEffect(() => {
    if (!enfocar.current) return
    raiz.current?.querySelector<HTMLElement>(`[data-tirador="${enfocar.current}"]`)?.focus()
    enfocar.current = null
  }, [orden, raiz])

  function conFlechas(e: KeyboardEvent, pieza: Pieza, nombre: string) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const nuevas = mover(secciones, pieza, e.key === 'ArrowUp' ? -1 : 1)
    if (nuevas === secciones) return
    enfocar.current = `${pieza.clase}-${pieza.id}`
    guardar(nuevas)
    const donde =
      pieza.clase === 'grupo'
        ? { lista: nuevas.map((x) => x.grupoId), grupo: '' }
        : (() => {
            const sec = nuevas.find((x) => x.categorias.includes(pieza.id))!
            const grupo = grupos.find((g) => g.id === sec.grupoId)?.nombre ?? 'sin grupo'
            return { lista: sec.categorias, grupo: grupos.length ? `, ${grupo}` : '' }
          })()
    setAviso(`${nombre}: posición ${donde.lista.indexOf(pieza.id) + 1}${donde.grupo}`)
  }

  const tirador = (pieza: Pieza, nombre: string) => (
    <button
      type="button"
      className={s.tirador}
      data-tirador={`${pieza.clase}-${pieza.id}`}
      aria-label={`Mover ${nombre}`}
      title="Arrastra para ordenar, o usa las flechas del teclado"
      onPointerDown={(e) => empezar(e, pieza)}
      onKeyDown={(e) => conFlechas(e, pieza, nombre)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0M7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0M7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
      </svg>
    </button>
  )

  function fila(id: number) {
    const dato = porId.get(id)
    if (!dato) return null
    const { c, idx } = dato
    const n = usos?.get(id)?.movimientos ?? 0
    return (
      <li
        key={id}
        className={s.row}
        data-categoria={id}
        data-arrastrando={(arrastrando?.clase === 'categoria' && arrastrando.id === id) || undefined}
      >
        {tirador({ clase: 'categoria', id }, c.nombre)}
        {/* Las categorías antiguas pueden venir sin color: el de la paleta por posición, como en los gráficos. */}
        <IconoCategoria icono={c.icono} color={c.color ?? PALETTE[idx % PALETTE.length]} punto={s.rowColor} />
        <div className={s.rowTexto}>
          <Link className={s.rowName} to={`/categorias/${id}`} title={`Ver ${c.nombre}`}>
            {c.nombre}
          </Link>
          <span className={s.rowDatos}>
            {usos &&
              (n > 0 ? (
                <Link
                  className={s.movimientos}
                  to={`/movimientos?categoria=${id}`}
                  aria-label={`Ver ${n} ${n === 1 ? 'movimiento' : 'movimientos'} de ${c.nombre}`}
                >
                  {n} {n === 1 ? 'movimiento' : 'movimientos'}
                </Link>
              ) : (
                <span>{usos.has(id) ? 'Sin movimientos' : 'Sin usar'}</span>
              ))}
            {etiqueta(c)}
          </span>
        </div>
        <IconButton icon="edit" label={`Editar ${c.nombre}`} onClick={() => p.onEditar(c)} />
        <IconButton icon="delete" label={`Eliminar ${c.nombre}`} danger onClick={() => p.onEliminar(c)} />
      </li>
    )
  }

  return (
    <div className={s.grupo} ref={raiz} data-moviendo={arrastrando ? true : undefined}>
      <div className={s.grupoHead}>
        <span className={`${s.dot} ${s[`dot_${tipo}`]}`} />
        <h3>{titulo}</h3>
        <span className={s.count}>{categorias.length}</span>
        <button type="button" className={s.nuevoGrupo} onClick={p.onNuevoGrupo}>
          + Grupo
        </button>
      </div>

      {categorias.length === 0 && grupos.length === 0 && <div className={s.vacio}>Sin categorías</div>}

      {orden.map((sec) => {
        const g = grupos.find((x) => x.id === sec.grupoId)
        // Con grupos, «Sin grupo» sale mientras tenga algo o se esté arrastrando algo que soltar ahí.
        if (!g && sec.categorias.length === 0 && (grupos.length === 0 || arrastrando?.clase !== 'categoria'))
          return null
        return (
          <div
            key={sec.grupoId ?? 'sin'}
            className={s.seccion}
            data-seccion={sec.grupoId ?? ''}
            data-arrastrando={(g && arrastrando?.clase === 'grupo' && arrastrando.id === g.id) || undefined}
          >
            {g ? (
              <div className={s.seccionHead}>
                {tirador({ clase: 'grupo', id: g.id }, `el grupo ${g.nombre}`)}
                <h4 title={g.nombre}>{g.nombre}</h4>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Añadir categoría en ${g.nombre}`}
                  title={`Añadir categoría en ${g.nombre}`}
                  onClick={() => p.onNueva(g.id)}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2" />
                  </svg>
                </button>
                <IconButton icon="edit" label={`Editar el grupo ${g.nombre}`} onClick={() => p.onEditarGrupo(g)} />
                <IconButton
                  icon="delete"
                  label={`Eliminar el grupo ${g.nombre}`}
                  danger
                  onClick={() => p.onEliminarGrupo(g, sec.categorias.length)}
                />
              </div>
            ) : (
              grupos.length > 0 && (
                <div className={s.seccionHead}>
                  <h4>Sin grupo</h4>
                </div>
              )
            )}
            {sec.categorias.length > 0 ? (
              <ul className={s.lista}>{sec.categorias.map(fila)}</ul>
            ) : (
              <div className={s.hueco}>Arrastra aquí una categoría</div>
            )}
          </div>
        )
      })}
      <span className={s.soloLector} role="status">
        {aviso}
      </span>
    </div>
  )
}
