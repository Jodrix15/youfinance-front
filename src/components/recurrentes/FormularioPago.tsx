import { useMemo, useState, type FormEvent } from 'react'
import {
  useActualizarRecurrente,
  useCategorias,
  useCrearCategoria,
  useCrearRecurrente,
} from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'
import MoneyInput from '@/components/ui/MoneyInput'
import CategoriaSelect from '@/components/ui/CategoriaSelect'
import { notifyOk, notifyError } from '@/lib/notify'
import { hoyISO } from '@/lib/fecha'
import { precioInicial } from '@/lib/recurrentes'
import type { Frecuencia, GastoRecurrenteResponse, TipoImporte, TipoPago } from '@/types/api'
import { num } from './comun'
import s from './Recurrentes.module.css'

/** Id del formulario: permite que el botón de guardar viva en el footer. */
const FORM_ID = 'form-recurrente'

type Props = {
  /** Sin `rec`, es un alta. */
  rec?: GastoRecurrenteResponse
  tipoPago: TipoPago
  onClose: () => void
}

/** Alta y edición de un recurrente o una suscripción. */
export default function FormularioPago({ rec, tipoPago, onClose }: Props) {
  const crearRecurrente = useCrearRecurrente()
  const actualizarRecurrente = useActualizarRecurrente()
  const crearCategoria = useCrearCategoria()
  const { data: categorias } = useCategorias()
  const gastoCats = useMemo(() => (categorias ?? []).filter((c) => c.tipo === 'GASTO'), [categorias])
  const saving = crearRecurrente.isPending || actualizarRecurrente.isPending || crearCategoria.isPending

  const [form, setForm] = useState({
    nombre: rec?.nombre ?? '',
    catName: rec?.categoriaNombre ?? '',
    tipoPago: rec?.tipoPago ?? tipoPago,
    frecuencia: rec?.frecuencia ?? ('MENSUAL' as Frecuencia),
    tipoImporte: rec?.tipoImporte ?? ('FIJO' as TipoImporte),
    // Al editar, el campo es el precio del ALTA (primero del historial), para corregirlo.
    importe: rec ? String(precioInicial(rec) ?? '') : '',
    fechaPrimerPago: rec?.fechaPrimerPago ?? hoyISO(),
  })
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  const fieldErr = (f: string) =>
    err?.field === f ? <div className={s.fieldError}>{err.msg}</div> : null

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    setErr(null)
  }

  async function resolverCategoriaId(name: string): Promise<number> {
    const existing = gastoCats.find((c) => c.nombre.toLowerCase() === name.toLowerCase())
    if (existing) return existing.id
    const created = await crearCategoria.mutateAsync({ nombre: name, tipo: 'GASTO' })
    return created.id
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const nombre = form.nombre.trim()
    const catName = form.catName.trim()
    const importe = num(form.importe)
    if (!nombre) return setErr({ field: 'nombre', msg: 'Indica el nombre.' })
    if (!catName) return setErr({ field: 'catName', msg: 'Indica una categoría.' })
    if (Number.isNaN(importe) || importe <= 0)
      return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (!form.fechaPrimerPago)
      return setErr({ field: 'fechaPrimerPago', msg: 'Indica la fecha del primer pago.' })

    try {
      const comun = {
        nombre,
        categoriaId: await resolverCategoriaId(catName),
        tipoPago: form.tipoPago,
        frecuencia: form.frecuencia,
        fechaPrimerPago: form.fechaPrimerPago,
        // Las suscripciones siempre son de importe fijo.
        tipoImporte: form.tipoPago === 'SUSCRIPCION' ? ('FIJO' as const) : form.tipoImporte,
      }
      if (!rec) {
        await crearRecurrente.mutateAsync({ ...comun, importeInicial: importe })
      } else {
        await actualizarRecurrente.mutateAsync({
          id: rec.id,
          ...comun,
          // El alta/baja se maneja con el interruptor de la lista, no aquí.
          active: rec.active,
          // Solo se manda si cambia: corrige el precio del alta, no crea un cambio de precio.
          importeInicial: precioInicial(rec) !== importe ? importe : undefined,
        })
      }
      notifyOk(`${nombre}: ${rec ? 'cambios guardados' : 'añadido'}`)
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={560}
      title={rec ? `Editar ${rec.nombre}` : tipoPago === 'SUSCRIPCION' ? 'Nueva suscripción' : 'Nuevo gasto recurrente'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className={s.btn} type="submit" form={FORM_ID} disabled={saving}>
            {saving ? 'Guardando…' : rec ? 'Guardar cambios' : 'Añadir'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.row}>
          <div className={s.field}>
            <label htmlFor="rec-nombre">Nombre</label>
            <input
              id="rec-nombre"
              type="text"
              placeholder={form.tipoPago === 'SUSCRIPCION' ? 'Ej: Netflix' : 'Ej: Alquiler'}
              value={form.nombre}
              aria-invalid={err?.field === 'nombre'}
              onChange={(e) => set('nombre', e.target.value)}
            />
            {fieldErr('nombre')}
          </div>
          <div className={s.field}>
            <label>Categoría</label>
            <CategoriaSelect
              value={form.catName}
              categorias={gastoCats}
              invalid={err?.field === 'catName'}
              onChange={(v) => set('catName', v)}
            />
            {fieldErr('catName')}
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Tipo</label>
            <Select
              value={form.tipoPago}
              options={[
                { value: 'RECURRENTE', label: 'Recurrente' },
                { value: 'SUSCRIPCION', label: 'Suscripción' },
              ]}
              onChange={(v) => set('tipoPago', v)}
              ariaLabel="Tipo"
            />
          </div>
          <div className={s.field}>
            <label>Frecuencia</label>
            <Select
              value={form.frecuencia}
              options={[
                { value: 'MENSUAL', label: 'Mensual' },
                { value: 'ANUAL', label: 'Anual' },
              ]}
              onChange={(v) => set('frecuencia', v)}
              ariaLabel="Frecuencia"
            />
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label htmlFor="rec-importe">{rec ? 'Precio inicial' : 'Importe'}</label>
            <MoneyInput
              id="rec-importe"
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
            <label htmlFor="rec-fecha">Fecha primer pago</label>
            <input
              id="rec-fecha"
              type="date"
              value={form.fechaPrimerPago}
              aria-invalid={err?.field === 'fechaPrimerPago'}
              onChange={(e) => set('fechaPrimerPago', e.target.value)}
            />
            {fieldErr('fechaPrimerPago')}
          </div>
          {form.tipoPago === 'RECURRENTE' && (
            <div className={s.field}>
              <label>Tipo de importe</label>
              <Select
                value={form.tipoImporte}
                options={[
                  { value: 'FIJO', label: 'Fijo' },
                  { value: 'VARIABLE', label: 'Variable' },
                ]}
                onChange={(v) => set('tipoImporte', v)}
                ariaLabel="Tipo de importe"
              />
            </div>
          )}
        </div>
        {rec && (
          <p className={s.hint}>
            «Precio inicial» solo corrige el del alta. Si ha cambiado de precio, usa «
            {rec.tipoImporte === 'VARIABLE' ? 'Importe del mes' : 'Nuevo precio'}» en su ficha.
          </p>
        )}
      </form>
    </Modal>
  )
}
