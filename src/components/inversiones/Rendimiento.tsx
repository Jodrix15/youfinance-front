import { useState, type ReactNode } from 'react'
import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import { fechaCorta } from '@/components/patrimonio/comun'
import { useTheme } from '@/context/ThemeContext'
import { colorCifra } from '@/lib/cifras'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { hoyISO } from '@/lib/fecha'
import { formatEur, formatPct } from '@/lib/format'
import { MESES_CORTOS, MESES_LARGOS } from '@/lib/recurrentes'
import type { PeriodoRendimiento, RendimientoInversion } from '@/types/api'
import { conSigno } from './cartera'
import s from './Cartera.module.css'

// El gráfico mezcla barras y línea: `Chart` no registra los controladores por sí solo.
ChartJS.register(BarController, LineController)

const VERDE = '#1d9e75'
const ROJO = '#f85149'

const nombreDe = (p: PeriodoRendimiento) => (p.mes ? `${MESES_LARGOS[p.mes - 1]} de ${p.anio}` : String(p.anio))
const euros = (n: number) => <span style={{ color: colorCifra('signo', n) }}>{conSigno(n, formatEur(n))}</span>

/** Lo que ya se sabe el primer día, sin esperar a tener historial. */
export interface PrimerDia {
  plusvalia: number
  cobrado12m: number
}

export function EmpiezaHoy({ datos }: { datos?: PrimerDia }) {
  return (
    <>
      <div className={s.vacio}>
        <b>Empieza a contar hoy</b>
        De antes no se sabe cuándo aportaste cada cantidad.{datos && ' Las primeras barras saldrán a partir de mañana, cuando cambien los precios.'}
      </div>
      {datos && (
        <div className={s.desglose}>
          <div>
            <Linea nombre="Ganancia de lo que tienes">{euros(datos.plusvalia)}</Linea>
            <Linea nombre="Dividendos e intereses, 12 meses" nota="De los ingresos que ya apuntas">{euros(datos.cobrado12m)}</Linea>
          </div>
          <div>
            <Linea nombre="Ganancia de lo vendido" nota="Desde hoy">—</Linea>
            <Linea nombre="Comisiones e impuestos" nota="Desde hoy, si los apuntas">—</Linea>
          </div>
        </div>
      )}
    </>
  )
}

/** Cuánto se ha ganado, por años o por meses, y de dónde sale. `anio` null = desde el principio. */
export default function Rendimiento({ datos, primerDia, anio, calor }: {
  datos: RendimientoInversion
  primerDia: PrimerDia
  anio: number | null
  calor: boolean
}) {
  if (!datos.desde) return <div className={s.vacio}>Todavía no hay posiciones de las que calcular el rendimiento.</div>
  if (datos.desde >= hoyISO()) return <EmpiezaHoy datos={primerDia} />
  const t = datos.total
  const tanto = (n: number | null) => (n == null ? '—' : <span style={{ color: colorCifra('signo', n) }}>{conSigno(n, formatPct(n))}</span>)
  const meses = anio == null ? datos.meses : datos.meses.filter((m) => m.anio === anio)
  return (
    <>
      <div className={s.resultado}>
        <b style={{ color: colorCifra('signo', t.ganado) }}>{conSigno(t.ganado, formatEur(t.ganado))}</b>
        <span className={s.nota}>{anio == null ? `ganado desde el ${fechaCorta(datos.desde)}` : `ganado en ${anio}`}</span>
      </div>
      {calor ? <Calor meses={meses} /> : <Barras periodos={anio == null ? datos.anios : meses} />}
      <div className={s.desglose}>
        <div>
          <Linea nombre="Subida o bajada del valor">{euros(t.valor)}</Linea>
          <Linea nombre="Dividendos e intereses">{euros(t.cobrado)}</Linea>
          <Linea nombre="Ganancia de lo vendido">{euros(t.vendido)}</Linea>
          <Linea nombre="Comisiones">{euros(t.comisiones)}</Linea>
          <Linea nombre="Impuestos">{euros(t.impuestos)}</Linea>
          <Linea nombre="Total ganado" total>{euros(t.ganado)}</Linea>
        </div>
        <div>
          <Linea nombre="Rentabilidad de las inversiones" nota="Sin que influya cuándo aportas">{tanto(t.rentabilidad)}</Linea>
          {t.rentabilidadAnual != null && <Linea nombre="La misma, al año">{tanto(t.rentabilidadAnual)}</Linea>}
          <Linea nombre="Rentabilidad de tu dinero" nota="Cuenta cuándo y cuánto aportaste">{tanto(t.rentabilidadDinero)}</Linea>
          {t.rentabilidadDineroAnual != null && <Linea nombre="La misma, al año">{tanto(t.rentabilidadDineroAnual)}</Linea>}
        </div>
      </div>
      <p className={s.nota}>
        El efectivo no cuenta. No es lo mismo que «Plusvalía total»: aquí se suman lo cobrado y lo vendido, se restan los
        gastos y se cuenta desde el {fechaCorta(datos.desde)}. Una subida cuenta el día que actualizas el precio.
      </p>
    </>
  )
}

const Linea = ({ nombre, nota, total, children }: { nombre: string; nota?: string; total?: boolean; children: ReactNode }) => (
  <div className={s.dato} data-total={total}>
    <span>{nombre}</span>
    <b>{children}{nota && <small>{nota}</small>}</b>
  </div>
)

function Barras({ periodos }: { periodos: PeriodoRendimiento[] }) {
  const { theme } = useTheme()
  const t = chartTheme()
  const valores = periodos.map((p) => p.rentabilidad)
  const conDato = valores.filter((v): v is number => v != null)
  const media = conDato.length > 1 ? conDato.reduce((a, v) => a + Number(v), 0) / conDato.length : null
  const porMeses = periodos.some((p) => p.mes)
  return (
    <div className={s.lienzo} role="img" aria-label={`Rentabilidad por ${porMeses ? 'meses' : 'años'}`}>
      <Chart
        key={theme}
        type="bar"
        data={{
          labels: periodos.map((p) => (p.mes ? MESES_CORTOS[p.mes - 1] : String(p.anio))),
          datasets: [
            {
              type: 'bar' as const,
              data: valores,
              backgroundColor: valores.map((v) => (Number(v) < 0 ? ROJO : VERDE)),
              borderRadius: 4,
              maxBarThickness: 56,
              order: 2,
            },
            ...(media == null ? [] : [{
              type: 'line' as const,
              data: periodos.map(() => media),
              borderColor: t.tick,
              borderDash: [3, 4],
              borderWidth: 1,
              pointRadius: 0,
              pointHoverRadius: 0,
              order: 1,
            }]),
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: hoverIndex,
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltipTheme(),
              displayColors: false,
              filter: (c) => c.datasetIndex === 0,
              callbacks: {
                title: (l) => (l.length ? nombreDe(periodos[l[0].dataIndex]) : ''),
                label: (c) => {
                  const p = periodos[c.dataIndex]
                  return [
                    `Rentabilidad: ${p.rentabilidad == null ? '—' : conSigno(p.rentabilidad, formatPct(p.rentabilidad))}`,
                    `Ganado: ${conSigno(p.ganado, formatEur(p.ganado))}`,
                    ...(p.gastos ? [`Comisiones e impuestos: ${formatEur(p.gastos)}`] : []),
                    ...(media == null ? [] : [`Media de los ${porMeses ? 'meses' : 'años'}: ${conSigno(media, formatPct(media))}`]),
                  ]
                },
              },
            },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0 } },
            y: {
              grid: { color: t.grid },
              border: { display: false },
              ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 6, callback: (v) => formatPct(Number(v)) },
            },
          },
        }}
      />
    </div>
  )
}

const corto = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
/** A partir de este porcentaje en un mes, el color ya no sube más. */
const TOPE = 6

function Calor({ meses }: { meses: PeriodoRendimiento[] }) {
  const [elegido, setElegido] = useState<string | null>(null)
  const anios = [...new Set(meses.map((m) => m.anio))].sort((a, b) => b - a)
  const mes = meses.find((m) => nombreDe(m) === elegido)
  return (
    <>
      <div className={s.calor}>
        <span className={s.calorMes} />
        {MESES_CORTOS.map((m) => <span key={m} className={s.calorMes}>{m}</span>)}
        {anios.map((a) => [
          <span key={a} className={s.calorAnio}>{a}</span>,
          ...MESES_CORTOS.map((nombre, i) => {
            const m = meses.find((x) => x.anio === a && x.mes === i + 1)
            if (m?.rentabilidad == null) return <span key={`${a}-${i}`} className={s.calorNada}><small>{nombre}</small>—</span>
            const r = Number(m.rentabilidad)
            const fuerza = Math.round(14 + Math.min(1, Math.abs(r) / TOPE) * 46)
            return (
              <button
                key={`${a}-${i}`}
                type="button"
                aria-pressed={elegido === nombreDe(m)}
                aria-label={`${nombreDe(m)}: ${conSigno(r, formatPct(r))}`}
                style={{ background: `color-mix(in srgb, var(${r < 0 ? '--down' : '--up'}) ${fuerza}%, transparent)` }}
                onClick={() => setElegido(nombreDe(m))}
              >
                <small>{nombre}</small>{corto.format(r)}
              </button>
            )
          }),
        ])}
      </div>
      <p className={s.nota} aria-live="polite">
        {mes
          ? <>{nombreDe(mes).replace(/^./, (c) => c.toUpperCase())}: <b style={{ color: colorCifra('signo', mes.ganado) }}>{conSigno(mes.ganado, formatEur(mes.ganado))}</b> ({conSigno(mes.rentabilidad!, formatPct(mes.rentabilidad))})</>
          : 'En porcentaje. Pulsa un mes para ver los euros.'}
      </p>
    </>
  )
}
