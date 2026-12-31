import { useState, type FormEvent } from 'react'
import {
  useApuntarPago,
  useCandidatosPago,
  useCuentasAbiertas,
  useDesenlazarPago,
  useEnlazarPago,
} from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { apiErrorMessage } from '@/lib/api'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { claveMes, cobroEnMes, fechaCorta, mesLargo } from '@/lib/recurrentes'
import { guardarUltimaCuenta, leerUltimaCuenta } from '@/lib/ultimaCuenta'
import type { CandidatoPago, GastoRecurrenteResponse } from '@/types/api'
import { num, resumenMovimiento } from './comun'
import s from './Recurrentes.module.css'

const FORM_PAGO_ID = 'form-pago-recurrente'
/** Los que se ven sin buscar: el resto son otros gastos de esas fechas. */
const A_LA_VISTA = 6

type Props = { rec: GastoRecurrenteResponse; anio: number; mes: number; onClose: () => void }

/** El pago de un mes: verlo si está enlazado; si no, elegir su movimiento o apuntar uno nuevo. */
export default function PagoModal({ rec, anio, mes, onClose }: Props) {
  const clave = claveMes(anio, mes)
  const cobro = cobroEnMes(rec, anio, mes)
  const pago = cobro?.pago
  const candidatos = useCandidatosPago(rec.id, clave, !pago)
  const enlazar = useEnlazarPago()
  const desenlazar = useDesenlazarPago()
  const apuntar = useApuntarPago()
  const { data: cuentas } = useCuentasAbiertas()
  // En una cuenta de inversión no se apuntan gastos.
  const corrientes = (cuentas ?? []).filter((c) => c.tipo !== 'INVERSION')

  const lista = candidatos.data ?? []
  const sugerido = lista.find((c) => c.sugerido)

  // null = lo que se propone mientras no se toque.
  const [tab, setTab] = useState<'elegir' | 'nuevo' | null>(null)
  const [marcado, setMarcado] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const [importe, setImporte] = useState(cobro?.importe != null ? String(cobro.importe) : '')
  const [fecha, setFecha] = useState(() => {
    const hoy = hoyISO()
    // Se paga hoy, salvo que el cobro sea de otro mes.
    return hoy.startsWith(clave) ? hoy : (cobro?.fecha ?? hoy)
  })
  const [cuentaElegida, setCuentaElegida] = useState<number | null>(null)
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)

  const vista = tab ?? (sugerido ? 'elegir' : 'nuevo')
  const elegido = marcado ?? sugerido?.transaccionId ?? null
  const habitual = rec.pagos?.[rec.pagos.length - 1]?.cuentaId ?? leerUltimaCuenta()
  const cuenta = corrientes.find((c) => c.id === (cuentaElegida ?? habitual)) ?? corrientes[0]
  const ocupado = enlazar.isPending || desenlazar.isPending || apuntar.isPending

  async function guardar(accion: () => Promise<unknown>, aviso: string) {
    if (ocupado) return
    try {
      await accion()
      notifyOk(aviso)
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (vista === 'elegir') {
      if (elegido === null) return setErr({ field: 'elegir', msg: 'Elige un movimiento.' })
      return guardar(
        () => enlazar.mutateAsync({ id: rec.id, mes: clave, transaccionId: elegido }),
        `${rec.nombre}: pagado`,
      )
    }
    const cantidad = num(importe)
    if (Number.isNaN(cantidad) || cantidad <= 0)
      return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (!fecha) return setErr({ field: 'fecha', msg: 'Indica la fecha.' })
    if (!cuenta) return setErr({ field: 'cuenta', msg: 'Elige la cuenta.' })
    return guardar(async () => {
      await apuntar.mutateAsync({ id: rec.id, mes: clave, cuentaId: cuenta.id, importe: cantidad, fecha })
      guardarUltimaCuenta(cuenta.id)
    }, `Gasto apuntado en ${cuenta.nombreCuenta}`)
  }

  const titulo = `${rec.nombre} · ${mesLargo(clave)}`

  if (pago)
    return (
      <Modal
        open
        onClose={onClose}
        maxWidth={480}
        title={titulo}
        footer={
          <>
            <button
              type="button"
              className="btn-ghost"
              style={{ marginRight: 'auto' }}
              disabled={ocupado}
              onClick={() =>
                guardar(() => desenlazar.mutateAsync({ id: rec.id, mes: clave }), 'Enlace quitado. El movimiento sigue ahí.')
              }
            >
              Quitar el enlace
            </button>
            <button type="button" className={s.btn} data-autofocus onClick={onClose}>
              Cerrar
            </button>
          </>
        }
      >
        <p className={s.mesTotal}>
          <b>{formatEur(pago.importe, true)}</b>
          <span className={s.pagadoTexto}>✓ Pagado</span>
        </p>
        <p className={s.modalSub}>
          {fechaCorta(pago.fecha)} · {pago.cuentaNombre}
          {pago.descripcion && ` · ${pago.descripcion}`}
          {pago.movimientos > 1 && ` · partido en ${pago.movimientos} movimientos`}
        </p>
        <p className={s.hint}>
          Los datos son los de su movimiento. Si lo borras en Movimientos, este mes deja de salir como pagado.
        </p>
      </Modal>
    )

  // Lo que se busca puede estar entre los que no se ven.
  const texto = busca.trim().toLowerCase()
  const encontrados = texto
    ? lista.filter((c) => `${resumenMovimiento(c)} ${c.categoriaNombre ?? ''}`.toLowerCase().includes(texto))
    : lista
  const visibles = texto ? encontrados.slice(0, 30) : encontrados.slice(0, A_LA_VISTA)

  const opcion = (c: CandidatoPago) => (
    <label key={c.transaccionId} className={s.candidato}>
      <input
        type="radio"
        name="movimiento"
        checked={elegido === c.transaccionId}
        onChange={() => {
          setMarcado(c.transaccionId)
          setErr(null)
        }}
      />
      <span>
        <span>{c.descripcion || c.categoriaNombre || 'Sin descripción'}</span>
        <small>
          {[fechaCorta(c.fecha), c.cuentaNombre, c.categoriaNombre].filter(Boolean).join(' · ')}
          {c.sugerido && <em> · Se parece</em>}
        </small>
      </span>
      <b>{formatEur(c.importe, true)}</b>
    </label>
  )

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={520}
      title={titulo}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={ocupado}>
            Cancelar
          </button>
          <button
            className={s.btn}
            type="submit"
            form={FORM_PAGO_ID}
            disabled={ocupado || candidatos.isLoading || (vista === 'elegir' && elegido === null)}
          >
            {ocupado ? 'Guardando…' : vista === 'elegir' ? 'Enlazar' : 'Apuntar el gasto'}
          </button>
        </>
      }
    >
      <form id={FORM_PAGO_ID} onSubmit={enviar} noValidate>
        <Tabs
          className={s.detailTabs}
          value={vista}
          onChange={(v) => {
            setTab(v)
            setErr(null)
          }}
          options={[
            { value: 'elegir', label: 'Ya está en Movimientos' },
            { value: 'nuevo', label: 'Apuntar uno nuevo' },
          ]}
        />
        {candidatos.isLoading ? (
          <Skeleton width="100%" height={140} />
        ) : vista === 'elegir' ? (
          candidatos.isError ? (
            <p className={s.fieldError}>{apiErrorMessage(candidatos.error)}</p>
          ) : lista.length === 0 ? (
            <p className={s.hint}>No hay gastos sin enlazar de esas fechas. Puedes apuntar uno nuevo.</p>
          ) : (
            <>
              {lista.length > A_LA_VISTA && (
                <div className={s.field}>
                  <input
                    type="search"
                    placeholder="Buscar por texto o importe…"
                    aria-label="Buscar un movimiento"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                  />
                </div>
              )}
              <div className={s.candidatos} role="radiogroup" aria-label="Movimiento que paga este mes">
                {visibles.map(opcion)}
              </div>
              {visibles.length === 0 && <p className={s.hint}>Ningún gasto coincide.</p>}
              {encontrados.length > visibles.length && (
                <p className={s.hint}>
                  {encontrados.length - visibles.length === 1
                    ? 'Hay 1 gasto más de esas fechas: búscalo por texto o importe.'
                    : `Hay ${encontrados.length - visibles.length} gastos más de esas fechas: búscalos por texto o importe.`}
                </p>
              )}
            </>
          )
        ) : (
          <>
            {sugerido && (
              <p className={s.overwriteNote}>
                Ya hay un movimiento que se parece: {resumenMovimiento(sugerido)}. Si es el mismo pago, enlázalo para no
                contarlo dos veces.
              </p>
            )}
            <div className={s.row}>
              <div className={s.field}>
                <label htmlFor="pago-importe">Importe</label>
                <MoneyInput
                  id="pago-importe"
                  data-autofocus
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={importe}
                  aria-invalid={err?.field === 'importe'}
                  onChange={(e) => {
                    setImporte(e.target.value)
                    setErr(null)
                  }}
                />
                {err?.field === 'importe' && <div className={s.fieldError}>{err.msg}</div>}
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
                {err?.field === 'fecha' && <div className={s.fieldError}>{err.msg}</div>}
              </div>
            </div>
            <div className={s.field}>
              <label>Cuenta</label>
              <Select
                value={cuenta ? String(cuenta.id) : ''}
                options={corrientes.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
                onChange={(v) => setCuentaElegida(Number(v))}
                placeholder="Elige una cuenta"
                ariaLabel="Cuenta"
              />
              {err?.field === 'cuenta' && <div className={s.fieldError}>{err.msg}</div>}
            </div>
            <p className={s.hint}>
              Se apunta como gasto{rec.categoriaNombre && ` de ${rec.categoriaNombre}`} en Movimientos y queda enlazado.
            </p>
          </>
        )}
        {err?.field === 'elegir' && <div className={s.fieldError}>{err.msg}</div>}
      </form>
    </Modal>
  )
}
