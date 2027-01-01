import { useState } from 'react'
import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import { Menu } from '@/components/inversiones/Desplegable'
import { useFlujoCaja, useMovimientos } from '@/hooks/useFinance'
import { useTheme } from '@/context/ThemeContext'
import { colorCifra } from '@/lib/cifras'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import { flujoPorDia } from '@/lib/gastos'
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
  /** Mes elegido (1-12), del que se ven los días, o null = todo el año, mes a mes. */
  const [mes, setMes] = useState<number | null>(null)
  const [desglose, setDesglose] = useState(false)
  // Agregado por mes calculado en el backend.
  const { data: flujo, isLoading, isError } = useFlujoCaja(anio)
  const movs = useMovimientos()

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

  // En el año en curso destaca el mes en el que estamos; el resto, atenuado.
  const destacado = mes === null && anio === anioHoy ? mesHoy - 1 : null
  const tono = (color: string) => tramos.map((_, i) => (destacado === null || destacado === i ? color : `${color}59`))
  const nombreAhorro = mes === null ? 'Ahorro' : 'Ahorro acumulado'
  const t = chartTheme()
  const ahorro = getComputedStyle(document.documentElement).getPropertyValue('--ahorro').trim() || '#b9a7f0'
  // Lo que se dibuja: los meses del año o los días del mes.
  const tramos = mes === null ? meses : flujoPorDia(movs.data ?? [], { anio, mes })
  // El último tramo que ha empezado; lo de después no ha pasado.
  const ultimo = mes === null
    ? (anioHoy - anio) * 12 + mesHoy - 1
    : (Date.UTC(anioHoy, mesHoy - 1, hoy.getDate()) - Date.UTC(anio, mes - 1, 1)) / 86_400_000
  // Por días, lo ahorrado se acumula: así acaba en el ahorro del mes.
  let suma = 0
  const ahorrado = tramos.map((x, i) => {
    const neto = x.ingresos - x.gastos
    suma += neto
    return i > ultimo && !x.ingresos && !x.gastos ? null : mes === null ? neto : Math.round(suma * 100) / 100
  })

  return (
    <WidgetFrame controles={
      <>
        <Pasos que="Año" texto={String(anio)} onPaso={(n) => setAnio(anio + n)} />
        <Menu opciones={PERIODOS} valor={String(mes ?? 0)} onChange={(v) => setMes(Number(v) || null)} ariaLabel="Periodo" />
      </>
    }>
      {isLoading || (mes !== null && movs.isLoading) ? <WidgetLoading /> : isError || (mes !== null && movs.isError) ? <WidgetError /> : (<>
      <div className={s.lienzo} style={{ cursor: mes === null ? 'pointer' : undefined }}>
       <div>
        <Chart
          key={`${theme}-${anio}-${mes}`}
          type="bar"
          data={{
            labels: mes === null ? MESES_CORTOS.map(mayuscula) : tramos.map((_, i) => String(i + 1)),
            datasets: [
              {
                type: 'line' as const,
                label: nombreAhorro,
                data: ahorrado,
                borderColor: ahorro,
                backgroundColor: ahorro,
                borderWidth: 2.5,
                borderCapStyle: 'round' as const,
                borderJoinStyle: 'round' as const,
                cubicInterpolationMode: 'monotone' as const,
                // Un solo valor no dibuja línea: se marca con un punto.
                pointRadius: ahorrado.map((v, i, l) => (i === destacado || (v !== null && i === 0 && l[1] === null) ? 4.5 : 0)),
                pointHoverRadius: 5,
                pointBorderColor: t.border,
                pointBorderWidth: 2,
                // El mes en curso no está cerrado: su tramo va discontinuo.
                segment: {
                  borderDash: (c) => (mes === null && anio === anioHoy && c.p1DataIndex >= mesHoy - 1 ? [4, 4] : undefined),
                },
              },
              {
                type: 'bar' as const,
                label: 'Ingresos',
                data: tramos.map((x) => x.ingresos),
                backgroundColor: tono(VERDE),
                borderRadius: 4,
                maxBarThickness: 28,
              },
              {
                // Hacia abajo, para comparar de un vistazo lo que entra y lo que sale.
                type: 'bar' as const,
                label: 'Gastos',
                data: tramos.map((x) => -x.gastos),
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
              if (mes === null && puntos.length) setMes(puntos[0].index + 1)
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                ...tooltipTheme(),
                callbacks: {
                  title: (c) => (mes === null ? c[0]?.label : `${c[0]?.label} de ${MESES_LARGOS[mes - 1]}`),
                  label: (c) => {
                    const v = Number(c.parsed.y)
                    return ` ${c.dataset.label}: ${formatEur(c.dataset.label === 'Gastos' ? -v : v)}`
                  },
                },
              },
            },
            scales: {
              x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0, maxTicksLimit: 16 } },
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
        <span><i style={{ background: 'var(--ahorro)' }} />{nombreAhorro}</span>
        <button type="button" className={s.enlace} onClick={() => setDesglose(true)}>Ver en qué</button>
      </div>
      <div className={f.cifras} aria-live="polite">
        <span>Ingresos <b style={{ color: colorCifra('ingreso', ingresos) }}>{formatEur(ingresos)}</b></span>
        <span>Gastos <b style={{ color: colorCifra('gasto', gastos) }}>{formatEur(gastos)}</b></span>
        <span>Ahorro <b style={{ color: colorCifra('signo', neto) }}>{formatEur(neto)}</b></span>
        <span title="Parte de los ingresos que no se ha gastado">
          Tasa <b style={{ color: colorCifra('signo', tasa) }}>{formatPct(tasa)}</b>
        </span>
      </div>
      </>)}

      {desglose && <DesgloseFlujo anio={anio} mes={mes} onClose={() => setDesglose(false)} />}
    </WidgetFrame>
  )
}
