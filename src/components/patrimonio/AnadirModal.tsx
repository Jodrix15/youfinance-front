import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import CuentaInversionModal from '@/components/inversiones/CuentaInversionModal'
import DeudaModal from '@/components/deudas/DeudaModal'
import { useCrearCuenta, useCuentasAbiertas } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import s from '@/pages/Cuentas.module.css'

const FORM_ID = 'form-cuenta'
type Paso = 'elegir' | 'corriente' | 'inversion' | 'deuda' | 'csv'

/** Primero qué se añade y después su formulario. Se monta al abrirse. */
export default function AnadirModal({ onClose }: { onClose: () => void }) {
  const [paso, setPaso] = useState<Paso>('elegir')
  const navigate = useNavigate()
  const { data: cuentas } = useCuentasAbiertas()

  if (paso === 'inversion') return <CuentaInversionModal open onClose={onClose} />
  if (paso === 'deuda') return <DeudaModal deuda={null} onClose={onClose} />
  if (paso === 'corriente') return <CuentaCorriente onClose={onClose} />

  const opcion = (p: Paso, titulo: string, detalle: string) => (
    <button key={p} type="button" className={s.opcion} onClick={() => setPaso(p)}>
      <b>{titulo}</b>
      <small>{detalle}</small>
    </button>
  )
  return paso === 'csv' ? (
    <Modal open onClose={onClose} title="¿De qué cuenta es el CSV?">
      {(cuentas ?? []).map((c) => (
        <button key={c.id} type="button" className={s.opcion} onClick={() => navigate(`/cuentas/${c.id}/importar`)}>
          <b>{c.nombreCuenta}</b>
        </button>
      ))}
    </Modal>
  ) : (
    <Modal open onClose={onClose} title="¿Qué quieres añadir?">
      {opcion('corriente', 'Cuenta corriente o ahorro', 'El dinero del banco o en efectivo')}
      {opcion('inversion', 'Cuenta de inversión', 'Un broker, fondos, P2P, cripto…')}
      {opcion('deuda', 'Deuda', 'Un préstamo, una hipoteca o lo que debes a alguien')}
      {!!cuentas?.length && opcion('csv', 'Movimientos de un CSV', 'El archivo que te da el banco, en una cuenta que ya tienes')}
    </Modal>
  )
}

function CuentaCorriente({ onClose }: { onClose: () => void }) {
  const crear = useCrearCuenta()
  const [nombre, setNombre] = useState('')
  const [saldo, setSaldo] = useState('')
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const n = nombre.trim()
    const importe = saldo.trim() === '' ? NaN : Number(saldo.replace(',', '.'))
    if (!n) return setErr({ field: 'nombre', msg: 'Indica el nombre de la cuenta.' })
    if (Number.isNaN(importe)) return setErr({ field: 'saldo', msg: 'Indica el saldo inicial (puede ser 0).' })
    try {
      await crear.mutateAsync({ nombreCuenta: n, saldoInicial: importe })
      notifyOk('Cuenta creada')
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={480}
      title="Nueva cuenta"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={crear.isPending}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={crear.isPending}>
            {crear.isPending ? 'Guardando…' : 'Añadir cuenta'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={guardar} noValidate className={s.fila2}>
        <div className={s.campo}>
          <label htmlFor="cc-nombre">Nombre</label>
          <input
            id="cc-nombre"
            placeholder="Ej: Cuenta corriente"
            value={nombre}
            aria-invalid={err?.field === 'nombre'}
            onChange={(e) => { setNombre(e.target.value); setErr(null) }}
          />
          {err?.field === 'nombre' && <div className={s.fieldError}>{err.msg}</div>}
        </div>
        <div className={s.campo}>
          <label htmlFor="cc-saldo">Saldo inicial</label>
          <MoneyInput
            id="cc-saldo"
            step="0.01"
            placeholder="0,00"
            value={saldo}
            aria-invalid={err?.field === 'saldo'}
            onChange={(e) => { setSaldo(e.target.value); setErr(null) }}
          />
          {err?.field === 'saldo' && <div className={s.fieldError}>{err.msg}</div>}
        </div>
      </form>
    </Modal>
  )
}
