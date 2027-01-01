import { useState, type FormEvent } from 'react'
import { useNuevoPrecioRecurrente } from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { colorCifra } from '@/lib/cifras'
import { notifyOk, notifyError } from '@/lib/notify'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { fechaCobro, fechaCorta } from '@/lib/recurrentes'
import type { GastoRecurrenteResponse } from '@/types/api'
import { num } from './comun'
import s from './Recurrentes.module.css'

const FORM_PRECIO_ID = 'form-nuevo-precio'

/** Cambio de precio con su fecha: añade una línea al historial. Solo para los fijos. */
export default function NuevoPrecioModal({ rec: precioRec, onClose }: { rec: GastoRecurrenteResponse; onClose: () => void }) {
  const nuevoPrecio = useNuevoPrecioRecurrente()
  const saving = nuevoPrecio.isPending
  const [precioImporte, setPrecioImporte] = useState('')
  const [precioFecha, setPrecioFecha] = useState(hoyISO())
  const [precioErr, setPrecioErr] = useState<{ field: string; msg: string } | null>(null)

  async function guardarNuevoPrecio(e: FormEvent) {
    e.preventDefault()
    const importe = num(precioImporte)
    if (Number.isNaN(importe) || importe <= 0)
      return setPrecioErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (!precioFecha) return setPrecioErr({ field: 'fecha', msg: 'Indica la fecha del cambio.' })
    try {
      await nuevoPrecio.mutateAsync({ id: precioRec.id, importe, fechaVariacionImporte: precioFecha })
      notifyOk('Nuevo precio guardado')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  const actual = Number(precioRec.importeActual ?? 0)
  const valor = num(precioImporte)
  const diff = !Number.isNaN(valor) && actual > 0 ? valor - actual : null
  // A qué cobro afecta: el del mes de la fecha si el cambio llega antes
  // (o el mismo día) que el cobro; si no, el del mes siguiente.
  let aviso = ''
  if (precioFecha && precioRec.frecuencia === 'MENSUAL') {
    const anio = Number(precioFecha.slice(0, 4))
    const mes = Number(precioFecha.slice(5, 7)) - 1
    const cobro = fechaCobro(precioRec, anio, mes)
    if (precioFecha <= cobro) {
      aviso = `Se aplica ya al cobro del ${fechaCorta(cobro)}.`
    } else {
      const sig = mes === 11 ? { anio: anio + 1, mes: 0 } : { anio, mes: mes + 1 }
      aviso = `El cobro del ${fechaCorta(cobro)} va con el precio anterior; el nuevo empieza en el del ${fechaCorta(fechaCobro(precioRec, sig.anio, sig.mes))}.`
    }
  } else if (precioFecha) {
    aviso = 'Se aplicará al primer cobro anual a partir de esa fecha.'
  }
  if (precioFecha > hoyISO()) {
    aviso += ` La lista seguirá mostrando ${formatEur(actual, true)} hasta el ${fechaCorta(precioFecha)}.`
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={480}
      title={`Nuevo precio · ${precioRec.nombre}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className={s.btn} type="submit" form={FORM_PRECIO_ID} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={FORM_PRECIO_ID} onSubmit={guardarNuevoPrecio} noValidate>
        <div className={s.row}>
          <div className={s.field}>
            <label>Nuevo importe</label>
            <MoneyInput
            data-autofocus
              autoFocus
              step="0.01"
              min="0"
              placeholder="0,00"
              value={precioImporte}
              aria-invalid={precioErr?.field === 'importe'}
              onChange={(e) => {
                setPrecioImporte(e.target.value)
                setPrecioErr(null)
              }}
            />
            {precioErr?.field === 'importe' && <div className={s.fieldError}>{precioErr.msg}</div>}
          </div>
          <div className={s.field}>
            <label>Precio actual</label>
            <div className={s.prevRef}>
              {formatEur(actual, true)}
              {diff !== null && (
                <strong style={{ color: colorCifra('subida', diff) }}>
                  {' · '}
                  {diff >= 0 ? '+' : '−'}
                  {formatEur(Math.abs(diff), true)}
                </strong>
              )}
            </div>
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Fecha del cambio</label>
            <input
              type="date"
              value={precioFecha}
              aria-invalid={precioErr?.field === 'fecha'}
              onChange={(e) => {
                setPrecioFecha(e.target.value)
                setPrecioErr(null)
              }}
            />
            {precioErr?.field === 'fecha' && <div className={s.fieldError}>{precioErr.msg}</div>}
          </div>
        </div>
        {aviso && <p className={s.hint}>{aviso}</p>}
      </form>
    </Modal>
  )
}
