import { Bar } from 'react-chartjs-2'
import { useTheme } from '@/context/ThemeContext'
import { chartTheme, tooltipTheme } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'

const corto = new Intl.DateTimeFormat('es-ES', { month: 'short' })
const etiqueta = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return m === 1 ? `${corto.format(new Date(a, 0, 1))} ${a}` : corto.format(new Date(a, m - 1, 1))
}

/** Lo apartado cada mes; por debajo de cero, el mes en que salió más de lo que entró. */
export default function GraficoAportaciones({ meses }: { meses: { mes: string; importe: number }[] }) {
  const { theme } = useTheme()
  const t = chartTheme()
  return (
    <Bar
      key={theme}
      data={{
        labels: meses.map((m) => etiqueta(m.mes)),
        datasets: [{ label: 'Apartado', data: meses.map((m) => m.importe), backgroundColor: '#1d9e75', borderRadius: 4, maxBarThickness: 48 }],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltipTheme(), callbacks: { label: (c) => ` ${formatEur(Number(c.parsed.y))}` } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0 } },
          y: {
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 6, callback: (v) => formatEur(Number(v), false) },
          },
        },
      }}
    />
  )
}
