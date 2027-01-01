import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import PanelLateral from '@/components/ui/PanelLateral'
import Select from '@/components/ui/Select'
import { useActualizarPrestamo, useCrearPrestamo, useCuentasAbiertas } from '@/hooks/useFinance'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { guardarUltimaCuenta, leerUltimaCuenta } from '@/lib/ultimaCuenta'
import type { Prestamo } from './prestamos'
import s from '@/pages/Deudas.module.css'

const FORM_ID = 'form-prestamo'
const SIN_CUENTA = 'ninguna'

interface Props {
  /** El que se edita, en el panel. Sin él es un alta, en ventana. */
  prestamo?: Prestamo
  onSucio?: () => void
  onVolver?: () => void
  onClose: () => void
  /** Con el id del que se ha guardado. */
  onGuardado: (id: number) => void
}

export default function PrestamoModal({ prestamo: p, onSucio, onVolver, onClose, onGuardado }: Props) {
  const { data: abiertas } = useCuentasAbiertas()
  const crear = useCrearPrestamo()
  const actualizar = useActualizarPrestamo()
  const cuentas = (abiertas ?? []).filter((c) => c.tipo !== 'INVERSION')
  const [form, setForm] = useState({
    quien: p?.quien ?? '',
    importe: p ? String(p.importe) : '',
    motivo: p?.motivo ?? '',
    fecha: p?.fecha ?? hoyISO(),
    prevista: p?.prevista ?? '',
    // null = la última que se usó.
    cuenta: null as string | null,
  })
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  const [ultima] = useState(leerUltimaCuenta)
  const cuenta = form.cuenta ?? String((cuentas.find((c) => c.id === ultima) ?? cuentas[0])?.id ?? SIN_CUENTA)
  const fieldErr = (f: string) => err?.field === f && <div className={s.fieldError}>{err.msg}</div>
  const saving = crear.isPending || actualizar.isPending

  function set(cambios: Partial<typeof form>) {
    setForm((f) => ({ ...f, ...cambios }))
    setErr(null)
    onSucio?.()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    const importe = Number(form.importe)
    if (!form.quien.trim()) return setErr({ field: 'quien', msg: 'Indica quién te debe el dinero.' })
    if (!(importe > 0)) return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (p && importe < p.devuelto)
      return setErr({ field: 'importe', msg: `Ya te ha devuelto ${formatEur(p.devuelto)}: no puede ser menos.` })
    if (!form.fecha) return setErr({ field: 'fecha', msg: 'Indica la fecha.' })
    if (form.prevista && form.prevista < form.fecha)
      return setErr({ field: 'prevista', msg: 'No puede ser antes de que te lo deba.' })
    const body = {
      quien: form.quien.trim(),
      motivo: form.motivo.trim() || null,
      importe,
      fecha: form.fecha,
      prevista: form.prevista || null,
    }
    try {
      if (p) {
        await actualizar.mutateAsync({ id: p.id, ...body })
        // En el panel, abajo a la derecha taparía los botones.
        notifyOk('Cambios guardados', 'bottom-center')
        return onGuardado(p.id)
      }
      const cuentaId = cuenta === SIN_CUENTA ? null : Number(cuenta)
      const nuevo = await crear.mutateAsync({ ...body, cuentaId })
      if (cuentaId) guardarUltimaCuenta(cuentaId)
      notifyOk('Apuntado en «Me deben»', 'bottom-center')
      onGuardado(nuevo.id)
    } catch (error) {
      notifyError(error)
    }
  }

  const Contenedor = p ? PanelLateral : Modal
  return (
    <Contenedor
      open
      onClose={onClose}
      {...(p && { onBack: onVolver })}
      maxWidth={560}
      title={p ? 'Editar' : 'Me deben dinero'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onVolver ?? onClose} disabled={saving}>Cancelar</button>
          <button className={s.btn} type="submit" form={FORM_ID} disabled={saving}>
            {saving ? 'Guardando…' : p ? 'Guardar cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.row}>
          <div className={s.field}>
            <label htmlFor="prestamo-quien">Quién te debe</label>
            <input id="prestamo-quien" type="text" maxLength={80} placeholder="Nombre" data-autofocus={!p || undefined} value={form.quien} aria-invalid={err?.field === 'quien'} onChange={(e) => set({ quien: e.target.value })} />
            {fieldErr('quien')}
          </div>
          <div className={s.field}>
            <label>Importe</label>
            <MoneyInput step="0.01" min="0" placeholder="0,00" aria-label="Importe" value={form.importe} aria-invalid={err?.field === 'importe'} onChange={(e) => set({ importe: e.target.value })} />
            {fieldErr('importe')}
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label htmlFor="prestamo-motivo">Por qué</label>
            <input id="prestamo-motivo" type="text" maxLength={255} placeholder="Opcional" value={form.motivo} onChange={(e) => set({ motivo: e.target.value })} />
          </div>
          <div className={s.field}>
            <label htmlFor="prestamo-fecha">Desde</label>
            <input id="prestamo-fecha" type="date" value={form.fecha} aria-invalid={err?.field === 'fecha'} onChange={(e) => set({ fecha: e.target.value })} />
            {fieldErr('fecha')}
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label htmlFor="prestamo-prevista">Cuándo te lo devuelve (opcional)</label>
            <input id="prestamo-prevista" type="date" value={form.prevista} aria-invalid={err?.field === 'prevista'} onChange={(e) => set({ prevista: e.target.value })} />
            {fieldErr('prevista')}
          </div>
          {!p && (
            <div className={s.field}>
              <label>El dinero salió de</label>
              <Select
                value={cuenta}
                options={[
                  ...cuentas.map((c) => ({ value: String(c.id), label: c.nombreCuenta })),
                  { value: SIN_CUENTA, label: 'Ya está apuntado, o es antiguo' },
                ]}
                onChange={(v) => set({ cuenta: v })}
                ariaLabel="El dinero salió de"
              />
            </div>
          )}
        </div>
        {!p && (
          <p className={s.hint}>
            {cuenta === SIN_CUENTA ? 'No crea ningún movimiento ni cambia el saldo. ' : 'Baja el saldo de la cuenta, pero no cuenta como gasto. '}
            Si el pago ya está en Movimientos, ábrelo allí y pulsa «Apuntar quién me debe».
          </p>
        )}
      </form>
    </Contenedor>
  )
}
