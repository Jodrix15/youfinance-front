import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'
import MoneyInput from '@/components/ui/MoneyInput'
import CategoriaSelect from '@/components/ui/CategoriaSelect'
import {
  useCategorias,
  useCrearCategoria,
  useCuentasAbiertas,
  usePagarDeuda,
} from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import { hoyISO } from '@/lib/fecha'
import type { DeudaResponse } from '@/types/api'
import s from '@/pages/Deudas.module.css'

const FORM_ID = 'form-pago-deuda'
const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

/**
 * Pago de una deuda desde una cuenta. El backend registra el gasto en la cuenta
 * y suma el importe a lo pagado, todo o nada.
 */
export default function PagarDeudaModal({
  deuda,
  onClose,
}: {
  deuda: DeudaResponse | null
  onClose: () => void
}) {
  const { data: cuentas } = useCuentasAbiertas()
  const { data: categorias } = useCategorias()
  const pagar = usePagarDeuda()
  const crearCategoria = useCrearCategoria()
  // Las cuentas de inversión no admiten gastos.
  const pagadoras = useMemo(
    () => (cuentas ?? []).filter((c) => c.tipo !== 'INVERSION'),
    [cuentas],
  )
  const catsGasto = useMemo(
    () => (categorias ?? []).filter((c) => c.tipo === 'GASTO'),
    [categorias],
  )

  const [cuentaId, setCuentaId] = useState('')
  const [catName, setCatName] = useState('')
  const [importe, setImporte] = useState('')
  const [fecha, setFecha] = useState(hoyISO())
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  const fieldErr = (f: string) =>
    err?.field === f ? <div className={s.fieldError}>{err.msg}</div> : null

  const pendiente = Number(deuda?.cantidadPendiente ?? 0)

  useEffect(() => {
    if (!deuda) return
    // Propone la cuota, sin pasarse de lo que queda por pagar.
    const cuota = Math.min(Number(deuda.cuota || 0), Number(deuda.cantidadPendiente || 0))
    setImporte(cuota > 0 ? String(cuota) : '')
    setCuentaId(pagadoras.length === 1 ? String(pagadoras[0].id) : '')
    setCatName('')
    setFecha(hoyISO())
    setErr(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deuda])

  const saving = pagar.isPending || crearCategoria.isPending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!deuda) return
    setErr(null)
    const imp = num(importe)
    const nombre = catName.trim()
    if (!cuentaId) return setErr({ field: 'cuenta', msg: 'Elige la cuenta.' })
    if (Number.isNaN(imp) || imp <= 0)
      return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (imp > pendiente)
      return setErr({ field: 'importe', msg: `Como máximo puedes pagar ${formatEur(pendiente)}.` })
    if (!nombre) return setErr({ field: 'categoria', msg: 'Indica una categoría.' })
    if (!fecha) return setErr({ field: 'fecha', msg: 'Indica la fecha.' })
    try {
      const existente = catsGasto.find((c) => c.nombre.toLowerCase() === nombre.toLowerCase())
      const categoriaId =
        existente?.id ?? (await crearCategoria.mutateAsync({ nombre, tipo: 'GASTO' })).id
      await pagar.mutateAsync({
        id: deuda.id,
        cuentaId: Number(cuentaId),
        categoriaId,
        importe: imp,
        fecha,
      })
      notifyOk('Pago registrado')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open={deuda !== null}
      onClose={onClose}
      maxWidth={520}
      title={deuda ? `Pagar ${deuda.nombreDeuda}` : ''}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className={s.btn} type="submit" form={FORM_ID} disabled={saving}>
            {saving ? 'Guardando…' : 'Registrar pago'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.row}>
          <div className={s.field}>
            <label>Desde la cuenta</label>
            <Select<string>
              value={cuentaId}
              invalid={err?.field === 'cuenta'}
              placeholder="Elige una cuenta"
              options={pagadoras.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
              onChange={(v) => {
                setCuentaId(v)
                setErr(null)
              }}
              ariaLabel="Desde la cuenta"
            />
            {fieldErr('cuenta')}
          </div>
          <div className={s.field}>
            <label>Importe</label>
            <MoneyInput
              step="0.01"
              min="0"
              placeholder="0,00"
              value={importe}
              aria-label="Importe"
              aria-invalid={err?.field === 'importe'}
              onChange={(e) => {
                setImporte(e.target.value)
                setErr(null)
              }}
            />
            {fieldErr('importe')}
          </div>
        </div>
        <div className={s.row}>
          <div className={s.field}>
            <label>Categoría</label>
            <CategoriaSelect
              value={catName}
              categorias={catsGasto}
              invalid={err?.field === 'categoria'}
              onChange={(v) => {
                setCatName(v)
                setErr(null)
              }}
            />
            {fieldErr('categoria')}
          </div>
          <div className={s.field}>
            <label htmlFor="pago-fecha">Fecha</label>
            <input
              id="pago-fecha"
              type="date"
              value={fecha}
              aria-invalid={err?.field === 'fecha'}
              onChange={(e) => {
                setFecha(e.target.value)
                setErr(null)
              }}
            />
            {fieldErr('fecha')}
          </div>
        </div>
        <p className={s.hint}>
          Se registra como gasto en la cuenta y se suma a lo pagado. Quedan{' '}
          {formatEur(pendiente)}. Si más tarde borras o cambias ese movimiento, corrige también la
          cantidad pagada de la deuda.
        </p>
      </form>
    </Modal>
  )
}
