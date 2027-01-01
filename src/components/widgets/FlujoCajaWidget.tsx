import { useState } from 'react'
import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import { Menu } from '@/components/inversiones/Desplegable'
import { useFlujoCaja } from '@/hooks/useFinance'
import { useTheme } from '@/context/ThemeContext'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import { MESES_CORTOS, MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import DesgloseFlujo from './DesgloseFlujo'
import { Pasos } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetError, WidgetLoading } from './WidgetState'
import f from './FlujoCaja.module.css'
import s from './Widgets.module.css'

// El gráfico mezcla barras y línea: `Chart` no registra los controladores por sí solo.
ChartJS.register(BarController, LineController)

const VERDE = '#1d9e75'
const ROJO = '#f85149'
const PERIODOS = ['Todo el año', ...MESES_LARGOS.map(mayuscula)].map((label, i) => ({ value: String(i), label }))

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
  const ahorro = getComputedStyle(document.documentElement).getPropertyValue('--ahorro').trim() || '#b9a7f0'
  // El mes elegido va a todo color y el resto, atenuado.
  const tono = (color: string) => meses.map((_, i) => (mes === null || mes === i + 1 ? color : `${color}59`))
  const esFuturo = (i: number) => anio > anioHoy || (anio === anioHoy && i + 1 > mesHoy)

  return (
    <WidgetFrame controles={
      <>
        <Pasos que="Año" texto={String(anio)} onPaso={(n) => cambiarAnio(anio + n)} />
        <Menu opciones={PERIODOS} valor={String(mes ?? 0)} onChange={(v) => setMes(Number(v) || null)} ariaLabel="Periodo" />
      </>
    }>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : (<>
      <div className={s.lienzo} style={{ cursor: 'pointer' }}>
       <div>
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
                borderColor: ahorro,
                backgroundColor: ahorro,
                borderWidth: 2.5,
                borderCapStyle: 'round' as const,
                borderJoinStyle: 'round' as const,
                cubicInterpolationMode: 'monotone' as const,
                // Solo lleva punto el mes elegido.
                pointRadius: meses.map((_, i) => (mes === i + 1 ? 4.5 : 0)),
                pointHoverRadius: 5,
                pointBorderColor: t.border,
                pointBorderWidth: 2,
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
                borderRadius: 4,
                maxBarThickness: 28,
              },
              {
                // Hacia abajo, para comparar de un vistazo lo que entra y lo que sale.
                type: 'bar' as const,
                label: 'Gastos',
                data: meses.map((m) => -m.gastos),
                backgroundColor: tono(ROJO),
                borderRadius: 4,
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
              legend: { display: false },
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
              x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0 } },
              y: {
                suggestedMax: 100,
                border: { display: false },
                grid: { color: (c) => (c.tick.value === 0 ? t.tick : t.grid) },
                ticks: {
                  color: t.tick,
                  font: { size: 11 },
                  maxTicksLimit: 5,
                  callback: (v) => formatEur(Number(v), false),
                },
              },
            },
          }}
        />
       </div>
      </div>
      <div className={s.leyenda}>
        <span><i data-cuadro style={{ background: VERDE }} />Ingresos</span>
        <span><i data-cuadro style={{ background: ROJO }} />Gastos</span>
        <span><i style={{ background: 'var(--ahorro)' }} />Ahorro</span>
        <button type="button" className={s.enlace} onClick={() => setDesglose(true)}>Ver en qué</button>
      </div>
      <div className={f.cifras} aria-live="polite">
        <span>Ingresos <b className={s.sube}>{formatEur(ingresos)}</b></span>
        <span>Gastos <b className={s.baja}>{formatEur(gastos)}</b></span>
        <span>Ahorro <b className={neto >= 0 ? s.sube : s.baja}>{formatEur(neto)}</b></span>
        <span title="Parte de los ingresos que no se ha gastado">
          Tasa <b className={tasa == null ? undefined : tasa >= 0 ? s.sube : s.baja}>{formatPct(tasa)}</b>
        </span>
      </div>
      </>)}

      {desglose && <DesgloseFlujo anio={anio} mes={mes} onClose={() => setDesglose(false)} />}
    </WidgetFrame>
  )
}
