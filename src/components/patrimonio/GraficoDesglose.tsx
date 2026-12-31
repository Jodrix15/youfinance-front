import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import { useTheme } from '@/context/ThemeContext'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import type { EvolucionPatrimonio } from '@/types/api'
import type { Grupo } from './comun'

ChartJS.register(BarController, LineController)

/** Lo que se tiene hacia arriba y lo que se debe hacia abajo, con el neto en línea. */
export default function GraficoDesglose({ ev, grupos, porTrimestre }: { ev: EvolucionPatrimonio; grupos: Grupo[]; porTrimestre: boolean }) {
  const { theme } = useTheme()
  const t = chartTheme()
  const tinta = getComputedStyle(document.documentElement).getPropertyValue('--tx1').trim() || '#8b949e'
  const etiqueta = (iso: string) => {
    const [a, m] = iso.split('-').map(Number)
    if (porTrimestre) return `T${Math.ceil(m / 3)} ${a}`
    return new Intl.DateTimeFormat('es-ES', { month: 'short', year: '2-digit' }).format(new Date(a, m - 1, 1))
  }
  const conDatos = grupos.flatMap((g) => {
    const valores = ev.grupos.find((x) => x.clave === g.clave)?.valores
    return valores?.some((v) => v) ? [{ ...g, valores }] : []
  })
  return (
    <Chart
      key={theme}
      type="bar"
      data={{
        labels: ev.fechas.map(etiqueta),
        datasets: [
          {
            type: 'line' as const,
            label: 'Patrimonio neto',
            data: ev.total,
            borderColor: tinta,
            backgroundColor: tinta,
            borderWidth: 2,
            pointRadius: 3,
          },
          ...conDatos.map((g) => ({
            type: 'bar' as const,
            label: g.titulo,
            data: g.valores.map((v) => (v == null ? null : g.deDeudas ? -v : Number(v))),
            backgroundColor: g.color,
            borderColor: t.border,
            borderWidth: 1,
            borderRadius: 3,
            maxBarThickness: 34,
          })),
        ],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: hoverIndex,
        plugins: {
          legend: { position: 'bottom', labels: { color: t.tick, boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            ...tooltipTheme(),
            callbacks: { label: (c) => ` ${c.dataset.label}: ${formatEur(Number(c.parsed.y))}` },
          },
        },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0 } },
          y: {
            stacked: true,
            border: { display: false },
            grid: { color: (c) => (c.tick.value === 0 ? t.tick : t.grid) },
            ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 6, callback: (v) => formatEur(Number(v), false) },
          },
        },
      }}
    />
  )
}
