import { useState } from 'react'
import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import Select from '@/components/ui/Select'
import { useFlujoCaja } from '@/hooks/useFinance'
import { useTheme } from '@/context/ThemeContext'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import { MESES_CORTOS, MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import DesgloseFlujo from './DesgloseFlujo'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './FlujoCaja.module.css'

// El gráfico mezcla barras y línea: `Chart` no registra los controladores por sí solo.
ChartJS.register(BarController, LineController)

const VERDE = '#1d9e75'
const ROJO = '#f85149'

export default function FlujoCajaWidget() {
  const { theme } = useTheme()
  const hoy = new Date()
  const anioHoy = hoy.getFullYear()
  const mesHoy = hoy.getMonth() + 1
  const [anio, setAnio] = useState(anioHoy)
  /** Mes elegido (1-12), o null = todo el año. */
  const [mes, setMes] = useState<number | null>(mesHoy)
  const [desglose, setDesglose] = useState(false)
  // Agregado por mes calculado en el backend.
  const { data: flujo, isLoading, isError } = useFlujoCaja(anio)

  if (isLoading) return <WidgetLoading />
  if (isError) return <WidgetError />

  function cambiarAnio(nuevo: number) {
    setAnio(nuevo)
    setMes(nuevo === anioHoy ? mesHoy : null)
  }

  const meses = MESES_CORTOS.map((_, i) => {
    const m = flujo?.find((f) => f.mes === i + 1)
    return { ingresos: Number(m?.ingresos || 0), gastos: Number(m?.gastos || 0) }
  })
  const periodo = mes === null ? meses : [meses[mes - 1]]
  const ingresos = periodo.reduce((a, m) => a + m.ingresos, 0)
  const gastos = periodo.reduce((a, m) => a + m.gastos, 0)
  const neto = ingresos - gastos
  // Parte de los ingresos que no se ha gastado. Sin ingresos no es calculable.
  const tasa = ingresos > 0 ? (neto / ingresos) * 100 : null

  const t = chartTheme()
  const tinta = getComputedStyle(document.documentElement).getPropertyValue('--tx1').trim() || '#8b949e'
  // El mes elegido va a todo color y el resto, atenuado.
  const tono = (color: string) => meses.map((_, i) => (mes === null || mes === i + 1 ? color : `${color}59`))
  const esFuturo = (i: number) => anio > anioHoy || (anio === anioHoy && i + 1 > mesHoy)

  return (
    <div className={s.widget}>
      <div className={s.barra}>
        <button type="button" className={s.nav} onClick={() => cambiarAnio(anio - 1)} aria-label="Año anterior">‹</button>
        <strong>{anio}</strong>
        <button type="button" className={s.nav} onClick={() => cambiarAnio(anio + 1)} aria-label="Año siguiente">›</button>
        <div className={s.periodo}>
          <Select
            value={String(mes ?? 0)}
            options={[
              { value: '0', label: 'Todo el año' },
              ...MESES_LARGOS.map((m, i) => ({ value: String(i + 1), label: mayuscula(m) })),
            ]}
            onChange={(v) => setMes(Number(v) || null)}
            ariaLabel="Periodo"
          />
        </div>
        <button type="button" className={`btn-ghost ${s.ver}`} onClick={() => setDesglose(true)}>
          Ver en qué
        </button>
      </div>

      <div className={s.grafico}>
        <Chart
          key={`${theme}-${anio}`}
          type="bar"
          data={{
            labels: MESES_CORTOS.map(mayuscula),
            datasets: [
              {
                type: 'line' as const,
                label: 'Ahorro',
                data: meses.map((m, i) =>
                  esFuturo(i) && !m.ingresos && !m.gastos ? null : m.ingresos - m.gastos,
                ),
                borderColor: tinta,
                backgroundColor: tinta,
                borderWidth: 2,
                pointRadius: 2,
                pointHoverRadius: 4,
                // El mes en curso no está cerrado: su tramo va discontinuo.
                segment: {
                  borderDash: (c) => (anio === anioHoy && c.p1DataIndex >= mesHoy - 1 ? [4, 4] : undefined),
                },
              },
              {
                type: 'bar' as const,
                label: 'Ingresos',
                data: meses.map((m) => m.ingresos),
                backgroundColor: tono(VERDE),
                borderRadius: 3,
                maxBarThickness: 28,
              },
              {
                // Hacia abajo, para comparar de un vistazo lo que entra y lo que sale.
                type: 'bar' as const,
                label: 'Gastos',
                data: meses.map((m) => -m.gastos),
                backgroundColor: tono(ROJO),
                borderRadius: 3,
                maxBarThickness: 28,
              },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: hoverIndex,
            onClick: (_e, puntos) => {
              if (puntos.length) setMes(puntos[0].index + 1)
            },
            plugins: {
              legend: {
                position: 'bottom',
                onClick: () => undefined,
                labels: {
                  color: t.tick,
                  boxWidth: 12,
                  font: { size: 11 },
                  // La muestra saldría atenuada: la toma de la primera barra.
                  generateLabels: () =>
                    ([['Ingresos', VERDE, 1], ['Gastos', ROJO, 2], ['Ahorro', tinta, 0]] as const).map(
                      ([text, color, datasetIndex]) => ({
                        text, datasetIndex, fillStyle: color, strokeStyle: color, fontColor: t.tick,
                      }),
                    ),
                },
              },
              tooltip: {
                ...tooltipTheme(),
                callbacks: {
                  label: (c) => {
                    const v = Number(c.parsed.y)
                    return ` ${c.dataset.label}: ${formatEur(c.dataset.label === 'Gastos' ? -v : v)}`
                  },
                },
              },
            },
            scales: {
              x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 10 } } },
              y: {
                grid: { color: (c) => (c.tick.value === 0 ? t.tick : t.grid) },
                ticks: {
                  color: t.tick,
                  font: { size: 10 },
                  maxTicksLimit: 6,
                  callback: (v) => formatEur(Number(v), false),
                },
              },
            },
          }}
        />
      </div>

      <div className={s.cifras} aria-live="polite">
        <span>Ingresos <strong style={{ color: 'var(--up)' }}>{formatEur(ingresos, true)}</strong></span>
        <span>Gastos <strong style={{ color: 'var(--down)' }}>{formatEur(gastos, true)}</strong></span>
        <span>
          Ahorro <strong style={{ color: neto >= 0 ? 'var(--up)' : 'var(--down)' }}>{formatEur(neto, true)}</strong>
        </span>
        <span title="Parte de los ingresos que no se ha gastado">
          Tasa{' '}
          <strong style={{ color: tasa == null ? 'var(--tx2)' : tasa >= 0 ? 'var(--up)' : 'var(--down)' }}>
            {formatPct(tasa)}
          </strong>
        </span>
      </div>

      {desglose && <DesgloseFlujo anio={anio} mes={mes} onClose={() => setDesglose(false)} />}
    </div>
  )
}
