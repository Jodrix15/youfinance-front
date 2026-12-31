import { useState } from 'react'
import Select from '@/components/ui/Select'
import { useDesenlazarPago, useEnlazarPago, useRecurrentes } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import { claveMes, cobroEnMes, mesLargo } from '@/lib/recurrentes'
import type { Movimiento } from '@/types/api'
import s from '@/pages/Movimientos.module.css'

type Props = {
  movimiento: Movimiento
  /** Hay cambios sin guardar en el formulario. */
  bloqueado: boolean
}

/** Qué recurrente paga un gasto. Se guarda al momento, aparte del formulario. */
export default function EnlaceRecurrente({ movimiento, bloqueado }: Props) {
  const { data: recs } = useRecurrentes()
  const enlazar = useEnlazarPago()
  const desenlazar = useDesenlazarPago()
  const [elegido, setElegido] = useState('')
  const ocupado = enlazar.isPending || desenlazar.isPending
  const { pagoDe } = movimiento

  // El mes del movimiento y, detrás, los de al lado: un recibo puede cargarse antes o después.
  const [anio, mes] = movimiento.fechaTransaccion.split('-').map(Number)
  const opciones = [0, -1, 1].flatMap((paso) => {
    const d = new Date(anio, mes - 1 + paso, 1)
    const clave = claveMes(d.getFullYear(), d.getMonth())
    return (recs ?? [])
      .filter((r) => {
        const cobro = cobroEnMes(r, d.getFullYear(), d.getMonth())
        return cobro && !cobro.pago
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((r) => ({ value: `${r.id}|${clave}`, label: `${r.nombre}, ${mesLargo(clave)}` }))
  })

  async function hacer(accion: () => Promise<unknown>, aviso: string) {
    try {
      await accion()
      notifyOk(aviso)
    } catch (error) {
      notifyError(error)
    }
  }

  if (!pagoDe && opciones.length === 0) return null
  return (
    <div className={s.enlace}>
      <div className={s.field}>
        <label>Recurrente que paga</label>
        {pagoDe ? (
          <div className={s.enlaceFila}>
            <span>
              ↻ {pagoDe.nombre}, {mesLargo(pagoDe.mes)}
            </span>
            <button
              type="button"
              className="btn-ghost"
              disabled={ocupado || bloqueado}
              onClick={() =>
                hacer(
                  () =>
                    desenlazar.mutateAsync({
                      id: pagoDe.recurrenteId,
                      mes: pagoDe.mes,
                      transaccionId: movimiento.id,
                    }),
                  'Enlace quitado',
                )
              }
            >
              Quitar
            </button>
          </div>
        ) : (
          <div className={s.enlaceFila}>
            <Select
              value={elegido}
              options={opciones}
              onChange={setElegido}
              placeholder="Ninguno"
              ariaLabel="Recurrente que paga"
              buscable
              disabled={bloqueado}
            />
            <button
              type="button"
              className="btn-ghost"
              disabled={!elegido || ocupado || bloqueado}
              onClick={() => {
                const [id, clave] = elegido.split('|')
                void hacer(
                  () => enlazar.mutateAsync({ id: Number(id), mes: clave, transaccionId: movimiento.id }),
                  'Enlazado: ese mes sale como pagado',
                )
              }}
            >
              Enlazar
            </button>
          </div>
        )}
      </div>
      {(pagoDe || bloqueado) && (
        <p className={s.hint}>
          {bloqueado
            ? 'Guarda antes los cambios de arriba.'
            : 'Si lo borras o lo pasas a una fecha a más de un mes, ese pago deja de constar.'}
        </p>
      )}
    </div>
  )
}
