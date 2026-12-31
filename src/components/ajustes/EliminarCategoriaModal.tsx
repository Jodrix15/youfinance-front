import { useState } from 'react'
import { useEliminarCategoria } from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'
import { familiaLabel } from '@/lib/familias'
import { notifyError, notifyOk } from '@/lib/notify'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import type { CategoriaResponse, UsoCategoria } from '@/types/api'
import s from './CategoriasManager.module.css'

interface Props {
  categoria: CategoriaResponse
  uso: UsoCategoria
  categorias: CategoriaResponse[]
  onClose: () => void
}

const cuantos = (n: number, uno: string, varios: string) => (n === 0 ? [] : [`${n}\u00a0${n === 1 ? uno : varios}`])

const enumerar = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} y ${x[x.length - 1]}`)

/** Borrar una categoría en uso: antes hay que decir a cuál pasa todo lo que tiene. */
export default function EliminarCategoriaModal({ categoria, uso, categorias, onClose }: Props) {
  const eliminar = useEliminarCategoria()
  const [destinoId, setDestinoId] = useState('')

  const candidatas = categorias.filter(
    (c) =>
      c.id !== categoria.id &&
      c.tipo === categoria.tipo &&
      (!uso.soloFamiliaInversion || c.origenIngreso === 'INVERSION'),
  )
  const destino = candidatas.find((c) => String(c.id) === destinoId)
  const cambiaFamilia = destino?.origenIngreso && destino.origenIngreso !== categoria.origenIngreso
  const tiene = enumerar([
    ...cuantos(uso.movimientos, 'movimiento', 'movimientos'),
    ...cuantos(uso.recurrentes, 'pago recurrente', 'pagos recurrentes'),
    ...cuantos(uso.inversiones, 'inversión', 'inversiones'),
    ...cuantos(uso.presupuestos, 'presupuesto', 'presupuestos'),
  ])

  async function confirmar() {
    if (!destino) return
    try {
      await eliminar.mutateAsync({ id: categoria.id, destinoId: destino.id })
      notifyOk(`Categoría eliminada. Lo que tenía está ahora en ${destino.nombre}`)
      onClose()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={440}
      title={`Eliminar «${categoria.nombre}»`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={eliminar.isPending}>
            Cancelar
          </button>
          {candidatas.length > 0 && (
            <button
              type="button"
              className={`${s.btn} ${s.btnPeligro}`}
              onClick={confirmar}
              disabled={!destino || eliminar.isPending}
            >
              {eliminar.isPending ? 'Pasando…' : 'Pasar y eliminar'}
            </button>
          )}
        </>
      }
    >
      <p className={s.texto}>
        La usan <b>{tiene}</b>.{' '}
        {candidatas.length > 0
          ? 'Elige a qué categoría pasan antes de eliminarla.'
          : uso.soloFamiliaInversion
            ? 'Tiene ingresos en cuentas de inversión y no hay otra categoría de la familia Inversión. Crea una para poder pasarlos.'
            : 'No hay otra categoría del mismo tipo. Crea una para poder pasarlos.'}
      </p>
      {candidatas.length > 0 && (
        <div className={s.modalField}>
          <label>Pasar a</label>
          <Select
            value={destinoId}
            options={opcionesCategoria(candidatas, (c) => String(c.id), (c) => c.nombre)}
            onChange={setDestinoId}
            placeholder="Elige una categoría"
            buscable
            ariaLabel="Categoría de destino"
          />
        </div>
      )}
      {uso.soloFamiliaInversion && candidatas.length > 0 && (
        <p className={s.nota}>
          Solo salen las de la familia Inversión, porque tiene ingresos en cuentas de inversión.
        </p>
      )}
      {destino && cambiaFamilia && (
        <p className={s.nota}>
          Estos ingresos pasarán a contar en la familia {familiaLabel(destino.origenIngreso!)}.
        </p>
      )}
      {destino && uso.presupuestos > 0 && (
        <p className={s.nota}>
          Si un presupuesto ya tiene «{destino.nombre}», se suman los dos importes.
        </p>
      )}
      {destino && <p className={s.nota}>No se puede deshacer.</p>}
    </Modal>
  )
}
