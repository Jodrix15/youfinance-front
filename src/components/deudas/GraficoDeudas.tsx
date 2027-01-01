import { useState } from 'react'
import { Menu, type OpcionMenu } from '@/components/inversiones/Desplegable'
import { ICONO } from '@/components/inversiones/iconos'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { fechaCorta } from '@/components/patrimonio/comun'
import { DonutChart } from '@/components/ui/DonutChart'
import Skeleton from '@/components/ui/Skeleton'
import { usePatrimonioEvolucion } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { PALETTE } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import type { RangoPatrimonio } from '@/types/api'
import { sumar, type Deuda } from './comun'
import s from './Deudas.module.css'

type Grafico = 'reparto' | 'evolucion'
type Ver = 'total' | 'deuda'

const CAPAS = 'M2 5l6-3 6 3-6 3zM2 8.5l6 3 6-3M2 11.5l6 3 6-3'
const GRAFICOS: OpcionMenu<Grafico>[] = [
  { value: 'reparto', label: 'Reparto', detalle: 'A quién le debes más', icono: ICONO.tarta },
  { value: 'evolucion', label: 'Evolución', detalle: 'Cómo ha ido bajando', icono: ICONO.linea },
]
const VER: OpcionMenu<Ver>[] = [
  { value: 'total', label: 'Total', detalle: 'Una sola línea' },
  { value: 'deuda', label: 'Por deuda', detalle: 'Una línea cada una' },
]
const PERIODOS: OpcionMenu<RangoPatrimonio>[] = [
  { value: 'M6', label: '6 meses' },
  { value: 'A1', label: '1 año' },
  { value: 'TODO', label: 'Todo' },
]

export default function GraficoDeudas({ deudas, onAbrir }: { deudas: Deuda[]; onAbrir: (id: number) => void }) {
  const [grafico, setGrafico] = useState<Grafico>('reparto')
  const [ver, setVer] = useState<Ver>('total')
  const [periodo, setPeriodo] = useState<RangoPatrimonio>('A1')
  return (
    <section className={`card ${s.grafico}`} aria-label="Gráfico">
      <div className={s.barra}>
        <div className={s.izquierda}>
          <Menu opciones={GRAFICOS} valor={grafico} onChange={setGrafico} ariaLabel="Gráfico" />
        </div>
        {grafico === 'evolucion' && (
          <>
            <Menu opciones={VER} valor={ver} onChange={setVer} ariaLabel="Ver" icono={CAPAS} />
            <Menu opciones={PERIODOS} valor={periodo} onChange={setPeriodo} ariaLabel="Periodo" icono={ICONO.calendario} />
          </>
        )}
      </div>
      {grafico === 'reparto'
        ? <Reparto deudas={deudas} onAbrir={onAbrir} />
        : <Evolucion deudas={deudas} ver={ver} periodo={periodo} />}
    </section>
  )
}

function Reparto({ deudas, onAbrir }: { deudas: Deuda[]; onAbrir: (id: number) => void }) {
  const vivas = deudas.filter((d) => d.pendiente > 0).sort((a, b) => b.pendiente - a.pendiente)
  const total = sumar(vivas, (d) => d.pendiente)
  if (vivas.length === 0) return <p className={s.vacio}>No te queda nada pendiente de pagar.</p>
  return (
    <div className={s.tarta}>
      <div className={s.rosco}>
        <DonutChart
          labels={vivas.map((d) => d.nombreDeuda)}
          values={vivas.map((d) => d.pendiente)}
          colors={vivas.map((d) => d.color)}
          legend={false}
          tooltipLabel={(c) => ` ${formatEur(Number(c.parsed))} · ${formatPct((Number(c.parsed) / total) * 100)}`}
        />
        <div><small>Pendiente</small><b style={{ color: colorCifra('deuda', total) }}>{formatEur(total)}</b></div>
      </div>
      <div>
        <div className={`${s.parte} ${s.parteCabeza}`}><span>Deuda</span><span>Peso</span><span>Pendiente</span></div>
        {vivas.map((d) => (
          <button key={d.id} type="button" className={s.parte} onClick={() => onAbrir(d.id)}>
            <span><i className={s.punto} style={{ background: d.color }} />{d.nombreDeuda}</span>
            <span>{formatPct((d.pendiente / total) * 100)}</span>
            <b style={{ color: colorCifra('deuda', d.pendiente) }}>{formatEur(d.pendiente)}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Solo lo que ya ha pasado: no se calcula cuándo se acabará de pagar. */
function Evolucion({ deudas, ver, periodo }: { deudas: Deuda[]; ver: Ver; periodo: RangoPatrimonio }) {
  const { data: ev, isError, error } = usePatrimonioEvolucion(periodo, 'AUTO', deudas.map((d) => `d-${d.id}`))
  if (isError) return <p className={s.vacio}>{apiErrorMessage(error)}</p>
  if (!ev) return <Skeleton height={220} style={{ marginTop: 14 }} />
  const total = sumar(deudas, (d) => d.pendiente)
  const desde = ev.deudas.findIndex((v) => v != null)
  const cambio = desde < 0 ? 0 : Math.round((total - Number(ev.deudas[desde])) * 100) / 100
  const series = ver === 'total'
    ? [{ nombre: 'Pendiente', valores: ev.deudas, color: PALETTE[0], area: true }]
    : deudas.map((d) => ({
        nombre: d.nombreDeuda,
        valores: ev.elementos.find((e) => e.clave === `d-${d.id}`)?.valores ?? [],
        color: d.color,
      }))
  return (
    <>
      <div className={s.resultado}>
        <b style={{ color: colorCifra('deuda', total) }}>{formatEur(total)}</b>
        {cambio !== 0 && (
          <span className={s.cambio} style={{ color: colorCifra('subida', cambio) }}>{cambio < 0 ? '−' : '+'}{formatEur(Math.abs(cambio))}</span>
        )}
        {desde >= 0 && desde < ev.fechas.length - 1 && <small>desde el {fechaCorta(ev.fechas[desde])}</small>}
      </div>
      <div className={s.lienzo}><GraficoEvolucion fechas={ev.fechas} series={series} /></div>
      <p className={s.nota}>
        {desde > 0 || deudas.some((d) => ev.faltan.includes(d.nombreDeuda))
          ? `No se sabe cuánto debías antes del ${fechaCorta(ev.fechas[Math.max(desde, 0)])}: los pagos antiguos se apuntaron sin su fecha. La línea crece con cada pago nuevo.`
          : 'Solo lo que ya ha pasado. Sube cuando añades una deuda.'}
      </p>
    </>
  )
}
