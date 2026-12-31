import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import PanelLateral from '@/components/ui/PanelLateral'
import Select from '@/components/ui/Select'
import { useEditarMovimientos } from '@/hooks/useFinance'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import { notifyError, notifyOk } from '@/lib/notify'
import type { CambiosMovimiento, CategoriaResponse, CuentaResponse, Movimiento } from '@/types/api'
import { categoriasPara, cuentasPara, esDeInversion, esTransferencia } from './comun'
import f from '@/pages/Movimientos.module.css'

const FORM_ID = 'form-varios'
const IGUAL = { value: '', label: 'Sin cambios' }

interface Props {
  movimientos: Movimiento[]
  categorias: CategoriaResponse[]
  cuentas: CuentaResponse[]
  enPanel: boolean
  onSucio: () => void
  onClose: () => void
  onHecho: () => void
}

/** Cambia lo mismo en varios movimientos. Lo que se deja en «Sin cambios» no se toca. */
export default function EditarVarios({
  movimientos,
  categorias,
  cuentas,
  enPanel,
  onSucio,
  onClose,
  onHecho,
}: Props) {
  const editar = useEditarMovimientos()
  const [form, setForm] = useState({ categoria: '', cuenta: '', fecha: '', descripcion: '' })
  const set = (cambios: Partial<typeof form>) => {
    setForm((x) => ({ ...x, ...cambios }))
    onSucio()
  }

  const transferencias = movimientos.some(esTransferencia)
  const inversion = movimientos.some(esDeInversion)
  const mezcla = new Set(movimientos.map((m) => m.tipoMovimiento)).size > 1

  // Por qué no se puede, si no se puede.
  const sinCategoria = transferencias
    ? 'Hay transferencias, que no llevan categoría.'
    : inversion
      ? 'Hay aportaciones o ventas de posiciones: su categoría se cambia una a una.'
      : mezcla
        ? 'Hay gastos e ingresos mezclados: marca solo unos u otros.'
        : null
  const sinCuenta = transferencias
    ? 'Hay transferencias: sus cuentas se cambian una a una.'
    : inversion
      ? 'Hay aportaciones o ventas de posiciones, que no se cambian de cuenta.'
      : null

  // Solo lo que valga para todos.
  const comunes = <T extends { id: number }>(de: (m: Movimiento) => T[]) =>
    movimientos.map(de).reduce((quedan, suyas) => quedan.filter((x) => suyas.some((y) => y.id === x.id)))
  const cats = sinCategoria ? [] : comunes((m) => categoriasPara(m, categorias, cuentas))
  const ctas = sinCuenta ? [] : comunes((m) => cuentasPara(m, cuentas))

  const cambios: CambiosMovimiento = {
    categoriaId: form.categoria ? Number(form.categoria) : undefined,
    cuentaId: form.cuenta ? Number(form.cuenta) : undefined,
    fecha: form.fecha >= '1900' ? form.fecha : undefined,
    descripcion: form.descripcion.trim() || undefined,
  }
  const hayCambios = Object.values(cambios).some((v) => v !== undefined)
  const n = movimientos.length

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!hayCambios || editar.isPending) return
    try {
      await editar.mutateAsync({ ids: movimientos.map((m) => m.id), cambios })
      notifyOk(n === 1 ? 'Movimiento actualizado' : `${n} movimientos actualizados`)
      onHecho()
    } catch (err) {
      notifyError(err)
    }
  }

  const Contenedor = enPanel ? PanelLateral : Modal
  return (
    <Contenedor
      open
      onClose={onClose}
      title={n === 1 ? 'Editar 1 movimiento' : `Editar ${n} movimientos`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={editar.isPending}>
            Cancelar
          </button>
          <button type="submit" form={FORM_ID} className={f.btn} disabled={!hayCambios || editar.isPending}>
            {editar.isPending ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={guardar} noValidate>
        <div className={f.row}>
          <div className={f.field}>
            <label>Categoría</label>
            <Select
              value={form.categoria}
              options={[IGUAL, ...opcionesCategoria(cats, (c) => String(c.id), (c) => c.nombre)]}
              onChange={(v) => set({ categoria: v })}
              buscable
              disabled={!!sinCategoria}
              ariaLabel="Categoría"
            />
            {sinCategoria && <p className={f.hint}>{sinCategoria}</p>}
          </div>
        </div>
        <div className={f.row}>
          <div className={f.field}>
            <label>Cuenta</label>
            <Select
              value={form.cuenta}
              options={[IGUAL, ...ctas.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))]}
              onChange={(v) => set({ cuenta: v })}
              disabled={!!sinCuenta}
              ariaLabel="Cuenta"
            />
            {sinCuenta && <p className={f.hint}>{sinCuenta}</p>}
          </div>
        </div>
        <div className={f.row}>
          <div className={f.field}>
            <label htmlFor="varios-fecha">Fecha</label>
            <input
              id="varios-fecha"
              type="date"
              value={form.fecha}
              onChange={(e) => set({ fecha: e.target.value })}
            />
          </div>
        </div>
        <div className={f.row}>
          <div className={f.field}>
            <label htmlFor="varios-descripcion">Descripción</label>
            <input
              id="varios-descripcion"
              type="text"
              placeholder="Sin cambios"
              value={form.descripcion}
              onChange={(e) => set({ descripcion: e.target.value })}
            />
          </div>
        </div>
      </form>
    </Contenedor>
  )
}
