import { useState, type FormEvent } from 'react'
import { useNuevoPrecioRecurrente } from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { colorCifra } from '@/lib/cifras'
import { notifyOk, notifyError } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import {
  MESES_CORTOS,
  MESES_LARGOS,
  claveMes,
  fechaCobro,
  importesPorMes,
  pagoDelMes,
} from '@/lib/recurrentes'
import type { GastoRecurrenteResponse } from '@/types/api'
import { num } from './comun'
import s from './Recurrentes.module.css'

const FORM_MES_ID = 'form-importe-mes'

/** Apunta el recibo de un mes concreto. Solo para los de importe variable. */
export default function ImporteMesModal({ rec: mesRec, onClose }: { rec: GastoRecurrenteResponse; onClose: () => void }) {
  const nuevoPrecio = useNuevoPrecioRecurrente()
  const saving = nuevoPrecio.isPending
  const porMes = importesPorMes(mesRec)
  const hoy = new Date()
  const [mesAnio, setMesAnio] = useState(hoy.getFullYear())
  const [mesSel, setMesSel] = useState({ anio: hoy.getFullYear(), mes: hoy.getMonth() })
  const [mesImporte, setMesImporte] = useState(() =>
    String(porMes.get(claveMes(hoy.getFullYear(), hoy.getMonth())) ?? ''),
  )
  const [mesErr, setMesErr] = useState<string | null>(null)

  function elegirMes(anio: number, mes: number) {
    setMesSel({ anio, mes })
    setMesImporte(String(porMes.get(claveMes(anio, mes)) ?? ''))
    setMesErr(null)
  }

  async function guardarImporteMes(e: FormEvent) {
    e.preventDefault()
    const importe = num(mesImporte)
    if (Number.isNaN(importe) || importe <= 0) return setMesErr('El importe debe ser mayor que 0.')
    try {
      await nuevoPrecio.mutateAsync({
        id: mesRec.id,
        importe,
        fechaVariacionImporte: fechaCobro(mesRec, mesSel.anio, mesSel.mes),
      })
      notifyOk(`Importe de ${MESES_LARGOS[mesSel.mes]} guardado`)
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  const pagado = pagoDelMes(mesRec, claveMes(mesSel.anio, mesSel.mes))
  const existente = porMes.get(claveMes(mesSel.anio, mesSel.mes))
  const prev = mesSel.mes === 0
    ? { anio: mesSel.anio - 1, mes: 11 }
    : { anio: mesSel.anio, mes: mesSel.mes - 1 }
  const importePrev = porMes.get(claveMes(prev.anio, prev.mes))
  const valor = num(mesImporte)
  const diff = importePrev != null && !Number.isNaN(valor) ? valor - importePrev : null
  const anioActual = hoy.getFullYear()
  const mesActual = hoy.getMonth()

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={520}
      title={`Importe del mes · ${mesRec.nombre}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className={s.btn} type="submit" form={FORM_MES_ID} disabled={saving || !!pagado}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={FORM_MES_ID} onSubmit={guardarImporteMes} noValidate>
        <div className={s.field}>
          <label>Mes</label>
          <div className={s.yearNav}>
            <button type="button" onClick={() => setMesAnio((a) => a - 1)} aria-label="Año anterior">‹</button>
            <strong>{mesAnio}</strong>
            <button
              type="button"
              onClick={() => setMesAnio((a) => Math.min(anioActual + 1, a + 1))}
              disabled={mesAnio >= anioActual + 1}
              aria-label="Año siguiente"
            >
              ›
            </button>
          </div>
          <div className={s.monthGrid}>
            {MESES_CORTOS.map((nombre, m) => {
              // Se pueden apuntar meses futuros: el importe entra en vigor al llegar ese mes.
              const futuro = mesAnio > anioActual || (mesAnio === anioActual && m > mesActual)
              const v = porMes.get(claveMes(mesAnio, m))
              const sel = mesSel.anio === mesAnio && mesSel.mes === m
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={sel}
                  className={`${s.monthBtn} ${v != null ? s.monthHas : ''} ${sel ? s.monthSel : ''} ${futuro ? s.monthFut : ''}`}
                  onClick={() => elegirMes(mesAnio, m)}
                >
                  {nombre}
                  <span>{v != null ? formatEur(v, false) : ''}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className={s.row} style={{ marginTop: 16 }}>
          <div className={s.field}>
            <label>
              Importe de {MESES_LARGOS[mesSel.mes]} {mesSel.anio}
            </label>
            <MoneyInput
            data-autofocus
              key={claveMes(mesSel.anio, mesSel.mes)}
              autoFocus
              step="0.01"
              min="0"
              placeholder="0,00"
              value={mesImporte}
              aria-invalid={mesErr !== null}
              disabled={!!pagado}
              onChange={(e) => {
                setMesImporte(e.target.value)
                setMesErr(null)
              }}
            />
            {mesErr && <div className={s.fieldError}>{mesErr}</div>}
          </div>
          <div className={s.field}>
            <label>Mes anterior</label>
            <div className={s.prevRef}>
              {importePrev == null ? (
                `Sin importe en ${MESES_CORTOS[prev.mes]}`
              ) : (
                <>
                  {MESES_CORTOS[prev.mes]}: {formatEur(importePrev, true)}
                  {diff !== null && (
                    <strong style={{ color: colorCifra('subida', diff) }}>
                      {' · '}
                      {diff >= 0 ? '+' : '−'}
                      {formatEur(Math.abs(diff), true)}
                      {importePrev > 0 && ` (${diff >= 0 ? '+' : '−'}${Math.abs((diff / importePrev) * 100).toFixed(0)}%)`}
                    </strong>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        {pagado && (
          <p className={s.overwriteNote}>
            Ya está pagado y cuenta lo que se pagó, {formatEur(pagado.importe, true)}. Para cambiarlo, corrige el
            importe del movimiento.
          </p>
        )}
        {existente != null && !pagado && (
          <p className={s.overwriteNote}>
            {MESES_LARGOS[mesSel.mes][0].toUpperCase() + MESES_LARGOS[mesSel.mes].slice(1)} ya tiene{' '}
            {formatEur(existente, true)}: al guardar se sustituye.
          </p>
        )}
        <p className={s.hint}>
          Se guarda como el cobro del {fechaCobro(mesRec, mesSel.anio, mesSel.mes)}.
          {(mesSel.anio > anioActual || (mesSel.anio === anioActual && mesSel.mes > mesActual)) &&
            ` Es un mes futuro: este importe pasará a ser el vigente el 1 de ${MESES_LARGOS[mesSel.mes]}.`}
        </p>
      </form>
    </Modal>
  )
}
