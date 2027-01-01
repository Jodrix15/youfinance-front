import { useMemo, useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import Select from '@/components/ui/Select'
import { useCobrarPrestamo, useCuentasAbiertas, useMovimientos } from '@/hooks/useFinance'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { leerUltimaCuenta } from '@/lib/ultimaCuenta'
import { fecha as textoFecha } from './comun'
import { nombraA, posiblesDevoluciones, type Prestamo } from './prestamos'
import f from '@/pages/Deudas.module.css'
import s from './Deudas.module.css'

const FORM_ID = 'form-cobro'
const MAX_INGRESOS = 4

/** Te ha devuelto dinero: con un ingreso que ya está apuntado o apuntándolo ahora. */
export default function CobrarModal({ prestamo: p, onClose }: { prestamo: Prestamo; onClose: () => void }) {
  const { data: abiertas } = useCuentasAbiertas()
  const { data: movs } = useMovimientos()
  const cobrar = useCobrarPrestamo()
  const cuentas = useMemo(() => (abiertas ?? []).filter((c) => c.tipo !== 'INVERSION'), [abiertas])
  const ingresos = useMemo(
    () => posiblesDevoluciones(p, movs ?? [], new Set(cuentas.map((c) => c.id))).slice(0, MAX_INGRESOS),
    [p, movs, cuentas],
  )
  const [elegido, setElegido] = useState<number | null>(null)
  // Sale elegido el que nombra a la persona; si no hay, apuntarlo ahora (0).
  const ingreso = elegido ?? (nombraA(ingresos[0]?.descripcion, p.quien) ? ingresos[0].id : 0)
  const [importe, setImporte] = useState(String(p.pendiente))
  const [fecha, setFecha] = useState(hoyISO())
  const [pedida, setPedida] = useState<string | null>(null)
  const [ultima] = useState(leerUltimaCuenta)
  const cuenta = pedida ?? String((cuentas.find((c) => c.id === ultima) ?? cuentas[0])?.id ?? '')
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  const fieldErr = (c: string) => err?.field === c && <div className={f.fieldError}>{err.msg}</div>

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (cobrar.isPending) return
    const n = Number(importe)
    if (!ingreso) {
      if (!(n > 0)) return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
      if (n > p.pendiente) return setErr({ field: 'importe', msg: `Como máximo te debe ${formatEur(p.pendiente)}.` })
      if (!fecha) return setErr({ field: 'fecha', msg: 'Indica la fecha.' })
      if (!cuenta) return setErr({ field: 'cuenta', msg: 'Elige la cuenta.' })
    }
    try {
      await cobrar.mutateAsync({ id: p.id, ...(ingreso ? { transaccionId: ingreso } : { cuentaId: Number(cuenta), importe: n, fecha }) })
      notifyOk('Devolución guardada', 'bottom-center')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  const opcion = (id: number, titulo: string, detalle: string, valor?: string) => (
    <label key={id} className={s.opcion}>
      <input type="radio" name="devolucion" checked={ingreso === id} onChange={() => { setElegido(id); setErr(null) }} />
      <span>{titulo}<small>{detalle}</small></span>
      {valor && <b>{valor}</b>}
    </label>
  )

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={520}
      title={`${p.quien} me ha pagado`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={cobrar.isPending}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.boton} disabled={cobrar.isPending}>
            {cobrar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <p style={{ marginBottom: 10 }}>Te debe <b>{formatEur(p.pendiente)}</b>.</p>
        {ingresos.map((m) =>
          opcion(m.id, m.descripcion || m.categoriaNombre || 'Ingreso', `${textoFecha(m.fechaTransaccion)} · ya está en ${m.cuentaNombre}`, formatEur(Number(m.importe))))}
        {opcion(0, 'Apuntarlo ahora', 'Crea el movimiento y sube el saldo')}
        {!ingreso && (
          <>
            <div className={f.row} style={{ marginTop: 12 }}>
              <div className={f.field}>
                <label>Importe</label>
                <MoneyInput step="0.01" min="0" aria-label="Importe" value={importe} aria-invalid={err?.field === 'importe'} onChange={(e) => { setImporte(e.target.value); setErr(null) }} />
                {fieldErr('importe')}
              </div>
              <div className={f.field}>
                <label htmlFor="cobro-fecha">Fecha</label>
                <input id="cobro-fecha" type="date" value={fecha} aria-invalid={err?.field === 'fecha'} onChange={(e) => { setFecha(e.target.value); setErr(null) }} />
                {fieldErr('fecha')}
              </div>
            </div>
            <div className={f.field}>
              <label>A la cuenta</label>
              <Select value={cuenta} options={cuentas.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))} onChange={setPedida} placeholder="Elige una cuenta" ariaLabel="A la cuenta" />
              {fieldErr('cuenta')}
            </div>
          </>
        )}
        <p className={f.hint}>No cuenta como ingreso: es tu dinero que vuelve.</p>
      </form>
    </Modal>
  )
}
