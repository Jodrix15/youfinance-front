import { useState, type FormEvent } from 'react'
import { useActualizarDeuda, useCrearDeuda } from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import PanelLateral from '@/components/ui/PanelLateral'
import Select from '@/components/ui/Select'
import MoneyInput from '@/components/ui/MoneyInput'
import { notifyOk, notifyError } from '@/lib/notify'
import { TIPOS_DEUDA } from '@/lib/tiposDeuda'
import type { DeudaResponse, Frecuencia, TipoDeuda } from '@/types/api'
import s from '@/pages/Deudas.module.css'

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

/** Id del formulario del modal: permite que el botón de guardar viva en el footer. */
const FORM_ID = 'form-deuda'

const EMPTY = {
  nombre: '',
  acreedor: '',
  importe: '',
  interesPct: '',
  pagada: '',
  cuota: '',
  frecuencia: 'MENSUAL',
  inicio: '',
  vencimiento: '',
  tipo: '',
}

interface Props {
  deuda: DeudaResponse | null
  onClose: () => void
  /** Se abre al lado de la lista en vez de encima. */
  enPanel?: boolean
  /** Se ha tocado algún campo y está sin guardar. */
  onSucio?: () => void
  /** En el panel: vuelve al detalle sin guardar. */
  onVolver?: () => void
  /** Con él, guardar no cierra. */
  onGuardado?: () => void
}

/** Alta (`deuda` null) y edición de una deuda. Se monta al abrirse. */
export default function DeudaModal({ deuda, onClose, enPanel, onSucio, onVolver, onGuardado }: Props) {
  const crearDeuda = useCrearDeuda()
  const actualizarDeuda = useActualizarDeuda()
  const [form, setForm] = useState(() =>
    deuda
      ? {
          nombre: deuda.nombreDeuda,
          acreedor: deuda.acreedor,
          importe: String(deuda.importe ?? ''),
          interesPct: deuda.interes != null ? String(deuda.interes) : '',
          pagada: String(deuda.cantidadPagada ?? ''),
          cuota: deuda.cuota != null ? String(deuda.cuota) : '',
          frecuencia: deuda.frecuencia ?? 'MENSUAL',
          inicio: deuda.fechaInicio ?? '',
          vencimiento: deuda.fechaVencimiento ?? '',
          tipo: deuda.tipo ?? '',
        }
      : { ...EMPTY },
  )
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  const fieldErr = (f: string) =>
    err?.field === f ? <div className={s.fieldError}>{err.msg}</div> : null
  const saving = crearDeuda.isPending || actualizarDeuda.isPending

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    setErr(null)
    onSucio?.()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    // Al editar el nombre es opcional: si se deja vacío, se conserva el actual.
    const nombre = form.nombre.trim() || deuda?.nombreDeuda || ''
    const acreedor = form.acreedor.trim()
    const importe = num(form.importe)
    if (!nombre) return setErr({ field: 'nombre', msg: 'Indica el nombre de la deuda.' })
    if (!acreedor) return setErr({ field: 'acreedor', msg: 'Indica el acreedor.' })
    if (Number.isNaN(importe) || importe <= 0)
      return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    // Fechas ISO (yyyy-mm-dd): la comparación de strings equivale a la de fechas.
    if (form.inicio && form.vencimiento && form.inicio > form.vencimiento)
      return setErr({
        field: 'inicio',
        msg: 'La fecha de inicio no puede ser posterior al vencimiento.',
      })

    const interesPct = num(form.interesPct)
    const pagada = num(form.pagada)
    const cuota = num(form.cuota)
    const body = {
      nombreDeuda: nombre,
      importe,
      acreedor,
      cantidadPagada: Number.isNaN(pagada) ? 0 : pagada,
      // Cuota mensual/anual real de la deuda (0 si no se indica).
      cuota: Number.isNaN(cuota) ? 0 : cuota,
      frecuencia: form.frecuencia as Frecuencia,
      // El interés se guarda como porcentaje (4,5 = 4,5%), se envía tal cual.
      interes: Number.isNaN(interesPct) ? undefined : interesPct,
      fechaInicio: form.inicio || null,
      fechaVencimiento: form.vencimiento || null,
      tipo: (form.tipo || null) as TipoDeuda | null,
    }

    try {
      if (!deuda) {
        await crearDeuda.mutateAsync(body)
        notifyOk('Deuda creada')
      } else {
        await actualizarDeuda.mutateAsync({ id: deuda.id, ...body })
        // En el panel, abajo a la derecha taparía los botones.
        notifyOk('Deuda actualizada', enPanel ? 'bottom-center' : undefined)
      }
      if (onGuardado) onGuardado()
      else onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  const Contenedor = enPanel ? PanelLateral : Modal

  return (
    <Contenedor
      open
      onClose={onClose}
      {...(enPanel && { onBack: onVolver })}
      maxWidth={560}
      title={!deuda ? 'Nueva deuda' : 'Editar deuda'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onVolver ?? onClose} disabled={saving}>
            Cancelar
          </button>
          <button className={s.btn} type="submit" form={FORM_ID} disabled={saving}>
            {saving ? 'Guardando…' : !deuda ? 'Añadir deuda' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.row}>
          <div className={s.field}>
            <label>{deuda ? 'Nombre (opcional)' : 'Nombre'}</label>
            <input
              type="text"
              placeholder="Ej: Hipoteca"
              value={form.nombre}
              aria-invalid={err?.field === 'nombre'}
              onChange={(e) => set('nombre', e.target.value)}
            />
            {fieldErr('nombre')}
          </div>
          <div className={s.field}>
            <label>Acreedor</label>
            <input
              type="text"
              placeholder="Ej: BBVA"
              value={form.acreedor}
              aria-invalid={err?.field === 'acreedor'}
              onChange={(e) => set('acreedor', e.target.value)}
            />
            {fieldErr('acreedor')}
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Importe</label>
            <MoneyInput
              step="0.01"
              min="0"
              placeholder="0,00"
              value={form.importe}
              aria-invalid={err?.field === 'importe'}
              onChange={(e) => set('importe', e.target.value)}
            />
            {fieldErr('importe')}
          </div>
          <div className={s.field}>
            <label htmlFor="deuda-interes">Interés total (%)</label>
            <input
              id="deuda-interes"
              type="number"
              step="0.01"
              min="0"
              placeholder="Ej: 5"
              value={form.interesPct}
              onChange={(e) => set('interesPct', e.target.value)}
            />
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Cantidad pagada</label>
            <MoneyInput
              step="0.01"
              min="0"
              placeholder="0,00"
              value={form.pagada}
              onChange={(e) => set('pagada', e.target.value)}
            />
          </div>
          <div className={s.field}>
            <label>Tipo de deuda</label>
            <Select
              value={form.tipo}
              options={[{ value: '', label: 'Sin clasificar' }, ...TIPOS_DEUDA]}
              onChange={(v) => set('tipo', v)}
              ariaLabel="Tipo de deuda"
            />
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Fecha de inicio</label>
            <input
              type="date"
              value={form.inicio}
              aria-invalid={err?.field === 'inicio'}
              onChange={(e) => set('inicio', e.target.value)}
            />
            {fieldErr('inicio')}
          </div>
          <div className={s.field}>
            <label>Vencimiento</label>
            <input
              type="date"
              value={form.vencimiento}
              onChange={(e) => set('vencimiento', e.target.value)}
            />
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Cuota</label>
            <MoneyInput
              step="0.01"
              min="0"
              placeholder="0,00"
              value={form.cuota}
              onChange={(e) => set('cuota', e.target.value)}
            />
          </div>
          <div className={s.field}>
            <label>Frecuencia de la cuota</label>
            <Select
              value={form.frecuencia}
              options={[
                { value: 'MENSUAL', label: 'Mensual' },
                { value: 'ANUAL', label: 'Anual' },
              ]}
              onChange={(v) => set('frecuencia', v)}
              ariaLabel="Frecuencia de la cuota"
            />
          </div>
        </div>
        <p className={s.hint}>
          El interés total se aplica una sola vez sobre el importe: 1.000 € al 5 % son
          1.050 € a pagar. No es la TAE, que es anual. El total y lo pendiente se
          calculan solos.
        </p>
      </form>
    </Contenedor>
  )
}
