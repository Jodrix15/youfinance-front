import { Line } from 'react-chartjs-2'
import { useTheme } from '@/context/ThemeContext'
import { chartTheme, crosshairPlugin, hoverIndex, puntoHover, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import type { ValoresPasados } from '@/types/api'
import { fechaCorta } from './comun'

export interface SerieLinea {
  nombre: string
  valores: ValoresPasados
  color: string
  /** Con el área de debajo rellena. */
  area?: boolean
  discontinua?: boolean
}

/** Valores en el tiempo. Un hueco en la línea es que ese día no se sabe cuánto había. */
export default function GraficoEvolucion({ fechas, series, unidad = 'euros', leyenda = true }: {
  fechas: string[]
  series: SerieLinea[]
  unidad?: 'euros' | 'pct'
  /** Sin ella, la página pone la suya. */
  leyenda?: boolean
}) {
  const { theme } = useTheme()
  const t = chartTheme()
  return (
    <Line
      key={theme}
      data={{
        labels: fechas.map(fechaCorta),
        datasets: series.map((serie) => ({
          label: serie.nombre,
          data: serie.valores,
          borderColor: serie.color,
          backgroundColor: serie.area ? `${serie.color}1f` : serie.color,
          fill: !!serie.area,
          borderDash: serie.discontinua ? [5, 5] : undefined,
          borderWidth: 2,
          cubicInterpolationMode: 'monotone' as const,
          spanGaps: false,
          // Un valor suelto entre huecos no dibuja línea: se marca con un punto.
          pointRadius: serie.valores.map((v, i, l) =>
            v != null && l[i - 1] == null && l[i + 1] == null ? 4 : 0),
          pointBackgroundColor: serie.color,
          ...puntoHover(),
        })),
      }}
      plugins={[crosshairPlugin]}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: hoverIndex,
        plugins: {
          legend: {
            display: leyenda && series.length > 1,
            position: 'bottom',
            labels: { color: t.tick, usePointStyle: true, pointStyle: 'line', font: { size: 11 } },
          },
          tooltip: {
            ...tooltipTheme(),
            callbacks: { label: (c) => ` ${c.dataset.label}: ${unidad === 'pct' ? formatPct(Number(c.parsed.y)) : formatEur(Number(c.parsed.y))}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 7, maxRotation: 0 } },
          y: {
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 6, callback: (v) => (unidad === 'pct' ? formatPct(Number(v)) : formatEur(Number(v), false)) },
          },
        },
      }}
    />
  )
}
