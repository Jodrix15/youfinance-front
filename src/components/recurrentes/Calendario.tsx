import { useEffect, useRef, useState } from 'react'
import { Tabs } from '@/components/ui/Tabs'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import {
  MESES_LARGOS,
  claveMes,
  cobrosDelMes,
  ESTADO_LABEL,
  esAnual,
  mayuscula,
  pagados,
  sumaCobros,
} from '@/lib/recurrentes'
import type { GastoRecurrenteResponse, TipoPago } from '@/types/api'
import type { AbrirVentana } from './comun'
import { FilaCobro, ImporteCobro } from './PagosMes'
import s from './Recurrentes.module.css'

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

type Props = { recs: GastoRecurrenteResponse[]; abrir: AbrirVentana }

/** Pestaña «Calendario»: en qué mes (o qué día) cae cada pago. */
export default function Calendario({ recs, abrir }: Props) {
  const hoy = hoyISO()
  const [vista, setVista] = useState<'anio' | 'mes'>('anio')
  const [sel, setSel] = useState({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 })
  const [tipo, setTipo] = useState<'TODO' | TipoPago>('TODO')
  const [soloAnuales, setSoloAnuales] = useState(false)

  // Al entrar, el mes en curso a la vista: a final de año queda por debajo del borde.
  const mesActualRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mesActualRef.current?.scrollIntoView?.({ block: 'center' })
  }, [])

  const delMes = (mes: number) =>
    cobrosDelMes(recs, sel.anio, mes, tipo === 'TODO' ? undefined : tipo).filter((c) => !soloAnuales || esAnual(c))

  function mover(paso: number) {
    const d = vista === 'anio' ? new Date(sel.anio + paso, sel.mes, 1) : new Date(sel.anio, sel.mes + paso, 1)
    setSel({ anio: d.getFullYear(), mes: d.getMonth() })
  }

  const unidad = vista === 'anio' ? 'Año' : 'Mes'
  const barra = (
    <div className={s.barra}>
      <div className={s.navFecha}>
        <button type="button" onClick={() => mover(-1)} aria-label={`${unidad} anterior`}>‹</button>
        <strong aria-live="polite">
          {vista === 'anio' ? sel.anio : `${mayuscula(MESES_LARGOS[sel.mes])} ${sel.anio}`}
        </strong>
        <button type="button" onClick={() => mover(1)} aria-label={`${unidad} siguiente`}>›</button>
      </div>
      <Tabs
        value={vista}
        onChange={setVista}
        options={[
          { value: 'anio', label: '12 meses' },
          { value: 'mes', label: 'Un mes' },
        ]}
      />
      <span className={s.hueco} />
      <Tabs
        value={tipo}
        onChange={setTipo}
        options={[
          { value: 'TODO', label: 'Todo' },
          { value: 'RECURRENTE', label: 'Recurrentes' },
          { value: 'SUSCRIPCION', label: 'Suscripciones' },
        ]}
      />
      <label className={s.casilla}>
        <input type="checkbox" checked={soloAnuales} onChange={(e) => setSoloAnuales(e.target.checked)} />
        Solo anuales
      </label>
    </div>
  )

  const leyenda = (
    <p className={s.leyenda}>
      <span className={s.puntoAnual} /> Anuales <span className={s.puntoMensual} /> Mensuales
      <span>✓ Pagado, con su movimiento. «Sin enlazar» no es un impago: no consta qué movimiento lo pagó.</span>
    </p>
  )

  if (vista === 'mes') {
    const cobros = delMes(sel.mes)
    const dias = new Date(sel.anio, sel.mes + 1, 0).getDate()
    const hueco = (new Date(sel.anio, sel.mes, 1).getDay() + 6) % 7
    const celdas = Array.from({ length: Math.ceil((hueco + dias) / 7) * 7 }, (_, i) => i - hueco + 1)
    return (
      <>
        {barra}
        <p className={s.resumen}>
          <span>Total del mes <b>{formatEur(sumaCobros(cobros), true)}</b></span>
          {cobros.length > 0 && (
            <span>Pagado <b>{formatEur(sumaCobros(pagados(cobros)), true)}</b>, {pagados(cobros).length} de {cobros.length}</span>
          )}
        </p>
        <div className={`pantalla-scroll ${s.zona}`}>
        <div className={s.calMes}>
          {DIAS.map((d) => (
            <div key={d} className={s.calDia}>{d}</div>
          ))}
          {celdas.map((d) =>
            d < 1 || d > dias ? (
              <div key={d} className={`${s.celda} ${s.fuera}`} />
            ) : (
              <div
                key={d}
                className={`${s.celda} ${`${claveMes(sel.anio, sel.mes)}-${String(d).padStart(2, '0')}` === hoy ? s.celdaHoy : ''}`}
              >
                <b>{d}</b>
                {cobros
                  .filter((c) => c.dia === d)
                  .map((c) => (
                    <button
                      key={c.rec.id}
                      type="button"
                      className={`${s.evento} ${esAnual(c) ? s.eventoAnual : ''}`}
                      aria-label={`${c.rec.nombre}, ${c.importe === null ? 'por apuntar' : formatEur(c.importe)}, ${ESTADO_LABEL[c.estado].toLowerCase()}`}
                      onClick={() => abrir({ tipo: 'pago', id: c.rec.id, anio: sel.anio, mes: sel.mes })}
                    >
                      <span>{c.pago && '✓ '}{c.rec.nombre}</span>
                      <b>{c.importe === null ? '?' : formatEur(c.importe, false)}</b>
                    </button>
                  ))}
              </div>
            ),
          )}
        </div>
        {/* En móvil los días solo llevan puntos: el detalle va en esta lista. */}
        <ul className={`card ${s.agenda}`}>
          {cobros.map((c) => (
            <FilaCobro key={c.rec.id} cobro={c} anio={sel.anio} mes={sel.mes} abrir={abrir} />
          ))}
          {cobros.length === 0 && <li>No hay pagos este mes.</li>}
        </ul>
        {leyenda}
        </div>
      </>
    )
  }

  const meses = MESES_LARGOS.map((nombre, mes) => {
    const cobros = delMes(mes)
    const anuales = cobros.filter(esAnual)
    const mensuales = cobros.filter((c) => !esAnual(c))
    return { nombre, mes, cobros, anuales, mensuales, total: sumaCobros(cobros), totalAnual: sumaCobros(anuales) }
  })
  const totalAnio = meses.reduce((a, m) => a + m.total, 0)
  const maximo = Math.max(...meses.map((m) => m.total))
  const caro = meses.find((m) => m.total === maximo)!
  const numAnuales = meses.reduce((a, m) => a + m.anuales.length, 0)
  const pendientes = meses.some((m) => m.cobros.some((c) => c.importe === null))
  const mesHoy = hoy.slice(0, 7)

  return (
    <>
      {barra}
      <p className={s.resumen}>
        <span>Todo el año <b>{formatEur(totalAnio, true)}</b></span>
        <span>
          Pagos anuales <b>{numAnuales}</b>
          {!soloAnuales && `, ${formatEur(meses.reduce((a, m) => a + m.totalAnual, 0), true)}`}
        </span>
        {maximo > 0 && <span>Mes más caro <b>{caro.nombre}</b>, {formatEur(maximo, true)}</span>}
        {pendientes && <span>Sin contar los recibos por apuntar</span>}
      </p>
      <div className={`pantalla-scroll ${s.zona}`}>
      <div className={s.meses}>
        {meses.map((m) => {
          const clave = claveMes(sel.anio, m.mes)
          const porApuntar = m.mensuales.filter((c) => c.importe === null).length
          return (
            <section
              key={m.mes}
              ref={clave === mesHoy ? mesActualRef : undefined}
              className={`${s.mes} ${clave < mesHoy ? s.mesPasado : ''} ${clave === mesHoy ? s.mesActual : ''}`}
              aria-label={`${mayuscula(m.nombre)} ${sel.anio}`}
            >
              <button
                type="button"
                className={s.mesCabecera}
                aria-label={`Ver los pagos de ${m.nombre}`}
                onClick={() => abrir({ tipo: 'mes', anio: sel.anio, mes: m.mes })}
              >
                <strong>{mayuscula(m.nombre)}</strong>
                {clave === mesHoy && <em>este mes</em>}
                <b>{formatEur(m.total, true)}</b>
              </button>
              <div className={s.barraMes} aria-hidden="true">
                <i style={{ width: `${maximo ? ((m.total - m.totalAnual) / maximo) * 100 : 0}%` }} />
                <i style={{ width: `${maximo ? (m.totalAnual / maximo) * 100 : 0}%` }} />
              </div>
              {m.anuales.map((c) => (
                <button
                  key={c.rec.id}
                  type="button"
                  className={s.anual}
                  title={`${c.rec.nombre}: ${ESTADO_LABEL[c.estado].toLowerCase()}`}
                  onClick={() => abrir({ tipo: 'pago', id: c.rec.id, anio: sel.anio, mes: m.mes })}
                >
                  <i>{c.dia}</i>
                  <span>
                    {c.pago && <span role="img" aria-label="Pagado">✓ </span>}
                    {c.rec.nombre}
                  </span>
                  <ImporteCobro cobro={c} />
                </button>
              ))}
              {m.anuales.length === 0 && <p className={s.sinAnuales}>Ningún pago anual</p>}
              {m.mensuales.length > 0 && (
                <p className={s.mesPie}>
                  <span>
                    {m.mensuales.length} {m.mensuales.length === 1 ? 'mensual' : 'mensuales'}
                    {porApuntar > 0 && <span className={s.pendiente}> ({porApuntar} por apuntar)</span>}
                  </span>
                  <span>{formatEur(m.total - m.totalAnual, true)}</span>
                </p>
              )}
              {/* Antes de enlazar nada no se dice «0 pagados»: parecería que se debe todo. */}
              {pagados(m.cobros).length > 0 && (
                <p className={s.mesPagados}>✓ {pagados(m.cobros).length} de {m.cobros.length} pagados</p>
              )}
            </section>
          )
        })}
      </div>
      {leyenda}
      </div>
    </>
  )
}
