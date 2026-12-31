import { useMemo, useState, type FormEvent } from 'react'
import { FAMILIA_OPTIONS, familiaLabel } from '@/lib/familias'
import {
  useActualizarCategoria,
  useCategorias,
  useCrearCategoria,
  useEliminarCategoria,
  useEliminarGrupoCategorias,
  useGruposCategorias,
  useGuardarGrupoCategorias,
  useUsosCategorias,
} from '@/hooks/useFinance'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Modal from '@/components/ui/Modal'
import { notifyOk, notifyError } from '@/lib/notify'
import { apiErrorMessage } from '@/lib/api'
import Skeleton from '@/components/ui/Skeleton'
import Select from '@/components/ui/Select'
import ColorPicker from '@/components/ui/ColorPicker'
import type {
  CategoriaResponse,
  GrupoCategoria,
  OrigenIngreso,
  TipoMovimiento,
  UsoCategoria,
} from '@/types/api'
import EliminarCategoriaModal from './EliminarCategoriaModal'
import IconoPicker from './IconoPicker'
import ListaCategorias from './ListaCategorias'
import s from './CategoriasManager.module.css'

/** Id del formulario del modal: permite que el botón de guardar viva en el footer. */
const FORM_ID = 'form-categoria'
const FORM_GRUPO = 'form-grupo-categorias'

const TIPOS: { value: TipoMovimiento; label: string }[] = [
  { value: 'GASTO', label: 'Gasto' },
  { value: 'INGRESO', label: 'Ingreso' },
  { value: 'INVERSION', label: 'Inversión' },
]

const GRUPOS: { tipo: TipoMovimiento; label: string }[] = [
  { tipo: 'GASTO', label: 'Gastos' },
  { tipo: 'INGRESO', label: 'Ingresos' },
  { tipo: 'INVERSION', label: 'Inversiones' },
]

const FAMILIA_COLOR: Record<OrigenIngreso, string> = {
  ACTIVO: 'var(--teal)',
  PASIVO: 'var(--blue)',
  INVERSION: 'var(--purple)',
}

function FamiliaBadge({ familia }: { familia: OrigenIngreso }) {
  return (
    <span
      style={{
        fontSize: 11,
        color: FAMILIA_COLOR[familia],
        border: `1px solid ${FAMILIA_COLOR[familia]}`,
        borderRadius: 20,
        padding: '1px 8px',
        whiteSpace: 'nowrap',
      }}
    >
      {familiaLabel(familia)}
    </span>
  )
}

/** Familia de una categoría de ingreso. */
function etiquetaFamilia(c: CategoriaResponse) {
  if (c.tipo !== 'INGRESO') return null
  if (c.origenIngreso) return <FamiliaBadge familia={c.origenIngreso} />
  return (
    <span
      style={{
        fontSize: 11,
        color: 'var(--tx3)',
        border: '1px dashed var(--border2)',
        borderRadius: 20,
        padding: '1px 8px',
        whiteSpace: 'nowrap',
      }}
    >
      Sin clasificar
    </span>
  )
}

export default function CategoriasManager() {
  const { data: categorias, isLoading, isError, error } = useCategorias()
  const crear = useCrearCategoria()
  const actualizar = useActualizarCategoria()
  const eliminar = useEliminarCategoria()
  const { data: grupos } = useGruposCategorias()
  const usosQuery = useUsosCategorias()
  const guardarGrupo = useGuardarGrupoCategorias()
  const eliminarGrupo = useEliminarGrupoCategorias()
  const confirm = useConfirm()

  // Alta y edición comparten el mismo modal. editCat null = alta.
  const [formOpen, setFormOpen] = useState(false)
  const [editCat, setEditCat] = useState<CategoriaResponse | null>(null)
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState<TipoMovimiento>('GASTO')
  const [origen, setOrigen] = useState<OrigenIngreso | ''>('ACTIVO')
  const [origenErr, setOrigenErr] = useState(false)
  // null = sin elegir: el backend asigna un color libre del grupo.
  const [color, setColor] = useState<string | null>(null)
  const [icono, setIcono] = useState<string | null>(null)
  const [grupoId, setGrupoId] = useState<number | null>(null)

  // Categoría en uso que se quiere borrar.
  const [borrando, setBorrando] = useState<{ categoria: CategoriaResponse; uso: UsoCategoria } | null>(null)
  // Grupo que se está creando (sin id) o renombrando.
  const [grupoForm, setGrupoForm] = useState<{ id?: number; tipo: TipoMovimiento; nombre: string } | null>(null)

  const usos = useMemo(
    () => usosQuery.data && new Map(usosQuery.data.map((u) => [u.categoriaId, u])),
    [usosQuery.data],
  )
  const gruposDe = (t: TipoMovimiento) => (grupos ?? []).filter((g) => g.tipo === t)

  const porTipo = useMemo(() => {
    const map: Record<TipoMovimiento, CategoriaResponse[]> = {
      GASTO: [],
      INGRESO: [],
      INVERSION: [],
      // Una transferencia no se categoriza (es un traspaso entre cuentas
      // propias), así que este cajón se queda siempre vacío. Está solo para
      // cubrir el tipo; ni TIPOS ni GRUPOS lo ofrecen en la interfaz.
      TRANSFERENCIA: [],
    }
    for (const c of categorias ?? []) map[c.tipo]?.push(c)
    return map
  }, [categorias])

  // Colores que ya usan las categorías del tipo abierto en el formulario: se
  // marcan en el selector para no repetirlos sin darse cuenta.
  const coloresUsados = useMemo(
    () =>
      porTipo[tipo]
        .filter((c) => c.id !== editCat?.id)
        .map((c) => c.color)
        .filter((c): c is string => Boolean(c)),
    [porTipo, tipo, editCat],
  )

  function abrirNueva(t: TipoMovimiento = 'GASTO', grupo: number | null = null) {
    setEditCat(null)
    setNombre('')
    setTipo(t)
    setGrupoId(grupo)
    setIcono(null)
    setOrigen('ACTIVO')
    setOrigenErr(false)
    setColor(null)
    setFormOpen(true)
  }

  function abrirEditar(c: CategoriaResponse) {
    setEditCat(c)
    setNombre(c.nombre)
    // El tipo de una categoría no se cambia desde aquí: se conserva el suyo.
    setTipo(c.tipo)
    // Sin clasificar: se deja vacío para que la familia la elija la persona, en
    // vez de guardarla como Activo sin que se dé cuenta.
    setOrigen(c.origenIngreso ?? '')
    setOrigenErr(false)
    setColor(c.color)
    setIcono(c.icono)
    setGrupoId(c.grupoId)
    setFormOpen(true)
  }

  function cerrarForm() {
    setFormOpen(false)
    setEditCat(null)
    setNombre('')
    setColor(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = nombre.trim()
    if (!n) return
    if (tipo === 'INGRESO' && !origen) {
      setOrigenErr(true)
      return
    }
    const origenIngreso = tipo === 'INGRESO' && origen ? origen : undefined
    try {
      if (editCat) {
        await actualizar.mutateAsync({
          id: editCat.id,
          nombre: n,
          tipo: editCat.tipo,
          origenIngreso,
          color,
          grupoId,
          icono,
        })
        notifyOk('Categoría actualizada')
      } else {
        await crear.mutateAsync({ nombre: n, tipo, origenIngreso, color, grupoId, icono })
        notifyOk('Categoría creada')
      }
      cerrarForm()
    } catch (err) {
      notifyError(err)
    }
  }

  async function onEliminar(c: CategoriaResponse) {
    // El uso se vuelve a pedir: con uno antiguo se preguntaría lo que no es.
    const { data, error: fallo } = await usosQuery.refetch()
    if (fallo || !data) return notifyError(fallo)
    const uso = data.find((u) => u.categoriaId === c.id)
    if (uso) return setBorrando({ categoria: c, uso })
    const ok = await confirm({
      title: 'Eliminar categoría',
      message: `¿Seguro que quieres eliminar "${c.nombre}"? No la usa nada. Esta acción no se puede deshacer.`,
      variant: 'danger',
      confirmText: 'Eliminar',
    })
    if (!ok) return
    try {
      await eliminar.mutateAsync({ id: c.id })
      notifyOk('Categoría eliminada')
    } catch (err) {
      notifyError(err)
    }
  }

  async function submitGrupo(e: FormEvent) {
    e.preventDefault()
    if (!grupoForm?.nombre.trim()) return
    try {
      await guardarGrupo.mutateAsync({ ...grupoForm, nombre: grupoForm.nombre.trim() })
      notifyOk(grupoForm.id ? 'Grupo actualizado' : 'Grupo creado')
      setGrupoForm(null)
    } catch (err) {
      notifyError(err)
    }
  }

  async function onEliminarGrupo(g: GrupoCategoria, cuantas: number) {
    const ok = await confirm({
      title: 'Eliminar grupo',
      message:
        cuantas === 0
          ? `¿Eliminar el grupo "${g.nombre}"? Está vacío.`
          : `¿Eliminar el grupo "${g.nombre}"? No se borra ninguna categoría: ${
              cuantas === 1 ? 'la que tiene se queda' : `las ${cuantas} que tiene se quedan`
            } sin grupo.`,
      variant: 'danger',
      confirmText: 'Eliminar grupo',
    })
    if (!ok) return
    try {
      await eliminarGrupo.mutateAsync(g.id)
      notifyOk('Grupo eliminado')
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <section className={s.card}>
      <div className="block-head">
        <h2 className={s.cardTitle} style={{ marginBottom: 0 }}>
          Gestión de categorías
        </h2>
        <button type="button" className={s.btn} onClick={() => abrirNueva()} disabled={crear.isPending}>
          + Añadir categoría
        </button>
      </div>

      {isLoading ? (
        <Skeleton width="100%" height={160} style={{ borderRadius: 12 }} />
      ) : isError ? (
        <div className={s.error}>{apiErrorMessage(error)}</div>
      ) : (
        <div className={s.grupos}>
          {GRUPOS.map((g) => (
            <ListaCategorias
              key={g.tipo}
              tipo={g.tipo}
              titulo={g.label}
              categorias={porTipo[g.tipo]}
              grupos={gruposDe(g.tipo)}
              usos={usos}
              etiqueta={etiquetaFamilia}
              onNueva={(grupo) => abrirNueva(g.tipo, grupo)}
              onEditar={abrirEditar}
              onEliminar={onEliminar}
              onNuevoGrupo={() => setGrupoForm({ tipo: g.tipo, nombre: '' })}
              onEditarGrupo={setGrupoForm}
              onEliminarGrupo={onEliminarGrupo}
            />
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={cerrarForm}
        maxWidth={440}
        title={editCat ? 'Editar categoría' : 'Nueva categoría'}
        footer={
          <>
            <button
              type="button"
              className="btn-ghost"
              onClick={cerrarForm}
              disabled={crear.isPending || actualizar.isPending}
            >
              Cancelar
            </button>
            <button
              className={s.btn}
              type="submit"
              form={FORM_ID}
              disabled={crear.isPending || actualizar.isPending || !nombre.trim()}
            >
              {crear.isPending || actualizar.isPending
                ? 'Guardando…'
                : editCat
                  ? 'Guardar cambios'
                  : 'Añadir categoría'}
            </button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={submit}>
          <div className={s.modalField}>
            <label>Nombre</label>
            <input
              className={s.input}
              type="text"
              placeholder="Ej: Alimentación"
              value={nombre}
              maxLength={40}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className={s.modalField}>
            <label>Tipo</label>
            {editCat ? (
              // El tipo no se puede cambiar: condicionaría el signo de los importes.
              <div className={s.readonly}>
                {TIPOS.find((t) => t.value === editCat.tipo)?.label ?? editCat.tipo}
              </div>
            ) : (
              <Select value={tipo} options={TIPOS} onChange={(v) => { setTipo(v); setGrupoId(null) }} ariaLabel="Tipo" />
            )}
          </div>
          {tipo === 'INGRESO' && (
            <div className={s.modalField}>
              <label>Familia del ingreso</label>
              <Select<OrigenIngreso | ''>
                value={origen}
                options={FAMILIA_OPTIONS}
                placeholder="Elige una familia"
                invalid={origenErr}
                onChange={(v) => {
                  setOrigen(v)
                  setOrigenErr(false)
                }}
                ariaLabel="Familia del ingreso"
              />
              {origenErr && (
                <div className={s.error}>Elige la familia para poder guardar la categoría.</div>
              )}
            </div>
          )}
          {gruposDe(tipo).length > 0 && (
            <div className={s.modalField}>
              <label>Grupo</label>
              <Select
                value={grupoId === null ? '' : String(grupoId)}
                options={[
                  { value: '', label: 'Sin grupo' },
                  ...gruposDe(tipo).map((g) => ({ value: String(g.id), label: g.nombre })),
                ]}
                onChange={(v) => setGrupoId(Number(v) || null)}
                ariaLabel="Grupo"
              />
            </div>
          )}
          <div className={s.modalField}>
            <label>Color (opcional)</label>
            <ColorPicker
              value={color}
              onChange={setColor}
              usados={coloresUsados}
              ariaLabel="Color de la categoría"
            />
          </div>
          <div className={s.modalField}>
            <label>Icono (opcional)</label>
            <IconoPicker value={icono} onChange={setIcono} color={color} />
          </div>
        </form>
      </Modal>

      <Modal
        open={grupoForm !== null}
        onClose={() => setGrupoForm(null)}
        title={grupoForm?.id ? 'Editar grupo' : `Nuevo grupo de ${GRUPOS.find((g) => g.tipo === grupoForm?.tipo)?.label.toLowerCase()}`}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setGrupoForm(null)} disabled={guardarGrupo.isPending}>
              Cancelar
            </button>
            <button
              className={s.btn}
              type="submit"
              form={FORM_GRUPO}
              disabled={guardarGrupo.isPending || !grupoForm?.nombre.trim()}
            >
              {guardarGrupo.isPending ? 'Guardando…' : grupoForm?.id ? 'Guardar cambios' : 'Crear grupo'}
            </button>
          </>
        }
      >
        <form id={FORM_GRUPO} onSubmit={submitGrupo}>
          <div className={s.modalField}>
            <label htmlFor="nombre-grupo">Nombre</label>
            <input
              id="nombre-grupo"
              className={s.input}
              type="text"
              placeholder="Ej: Vivienda"
              value={grupoForm?.nombre ?? ''}
              maxLength={40}
              onChange={(e) => setGrupoForm((g) => g && { ...g, nombre: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {borrando && (
        <EliminarCategoriaModal {...borrando} categorias={categorias ?? []} onClose={() => setBorrando(null)} />
      )}
    </section>
  )
}
