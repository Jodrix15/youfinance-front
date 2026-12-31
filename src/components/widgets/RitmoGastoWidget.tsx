import { Line } from 'react-chartjs-2'
import { useTheme } from '@/context/ThemeContext'
import { useMovimientos } from '@/hooks/useFinance'
import { chartTheme, crosshairPlugin, hoverIndex, puntoHover, tooltipTheme } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import { gastoAcumulado, mesDe, sumarMeses } from '@/lib/gastos'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'

/** Lo gastado este mes, día a día, sobre lo gastado el mes pasado. Solo datos reales. */
export default function RitmoGastoWidget() {
  const { theme } = useTheme()
  const { data, isLoading, isError } = useMovimientos()

  if (isLoading) return <WidgetLoading />
  if (isError) return <WidgetError />

  const hoy = new Date()
  const dia = hoy.getDate()
  const mes = mesDe(hoy)
  const anterior = sumarMeses(mes, -1)
  const actual = gastoAcumulado(data ?? [], mes)
  const pasado = gastoAcumulado(data ?? [], anterior)
  if (!actual[dia - 1] && !pasado[pasado.length - 1])
    return <WidgetEmpty message="Sin gastos este mes ni el pasado." />

  const nombre = mayuscula(MESES_LARGOS[mes.mes - 1])
  const nombreAnterior = mayuscula(MESES_LARGOS[anterior.mes - 1])
  const llevas = actual[dia - 1]
  // El día 31 no existe en todos los meses: entonces cuenta el mes pasado entero.
  const diaAnterior = Math.min(dia, pasado.length)
  const diferencia = Math.round((llevas - pasado[diaAnterior - 1]) * 100) / 100

  const dias = Math.max(actual.length, pasado.length)
  const t = chartTheme()
  const linea = { borderWidth: 2, pointRadius: 0, ...puntoHover() }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: 8, flexShrink: 0 }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--tx1)' }}>{formatEur(llevas)}</div>
        <div style={{ fontSize: 12, color: 'var(--tx2)' }}>
          {diferencia === 0 ? (
            'Lo mismo'
          ) : (
            <b style={{ color: diferencia > 0 ? 'var(--down)' : 'var(--up)' }}>
              {formatEur(Math.abs(diferencia))} {diferencia > 0 ? 'más' : 'menos'}
            </b>
          )}{' '}
          que el {diaAnterior} de {nombreAnterior.toLowerCase()}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Line
          key={theme}
          plugins={[crosshairPlugin]}
          data={{
            labels: Array.from({ length: dias }, (_, i) => String(i + 1)),
            datasets: [
              {
                label: nombre,
                // Lo que queda de mes no se dibuja: aún no ha pasado.
                data: actual.map((v, i) => (i < dia ? v : null)),
                borderColor: '#2f81f7',
                backgroundColor: 'rgba(47, 129, 247, 0.12)',
                fill: true,
                stepped: true,
                ...linea,
                // El día 1 una línea no se vería.
                pointRadius: dia === 1 ? 4 : 0,
              },
              {
                label: nombreAnterior,
                data: pasado,
                borderColor: t.tick,
                backgroundColor: t.tick,
                borderDash: [5, 4],
                stepped: true,
                ...linea,
              },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: hoverIndex,
            plugins: {
              legend: { position: 'bottom', labels: { color: t.tick, usePointStyle: true, pointStyle: 'line', font: { size: 11 } } },
              tooltip: {
                ...tooltipTheme(),
                callbacks: {
                  title: (c) => `Hasta el día ${c[0]?.label ?? ''}`,
                  label: (c) => ` ${c.dataset.label}: ${formatEur(Number(c.parsed.y))}`,
                },
              },
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 10 }, maxTicksLimit: 8, maxRotation: 0 } },
              y: {
                beginAtZero: true,
                grid: { color: t.grid },
                ticks: { color: t.tick, font: { size: 10 }, maxTicksLimit: 6, callback: (v) => formatEur(Number(v), false) },
              },
            },
          }}
        />
      </div>
    </div>
  )
}
