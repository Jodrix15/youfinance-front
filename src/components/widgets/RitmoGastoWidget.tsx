import { useState } from 'react'
import { Line } from 'react-chartjs-2'
import { Menu } from '@/components/inversiones/Desplegable'
import { useTheme } from '@/context/ThemeContext'
import { useMovimientos } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { chartTheme, crosshairPlugin, hoverIndex, puntoHover, tooltipTheme } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import { mesDe, ritmoDeGasto, type Comparacion } from '@/lib/gastos'
import { MESES_CORTOS, MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { Cifra } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

const AZUL = '#2f81f7'
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Lo que llevas gastado, comparado con lo que llevabas en otra época. Solo datos reales. */
export default function RitmoGastoWidget() {
  const { theme } = useTheme()
  const { data, isLoading, isError } = useMovimientos()
  const [con, setCon] = useState<Comparacion>('mes')
  const hoy = new Date()
  const { anio, mes } = mesDe(hoy)
  const r = ritmoDeGasto(data ?? [], con, hoy)

  const opciones: { value: Comparacion; label: string }[] = [
    { value: 'semana', label: 'Esta semana y la pasada' },
    { value: 'mes', label: 'Este mes y el pasado' },
    { value: 'mesAnioPasado', label: `Este mes y el mismo de ${anio - 1}` },
    { value: 'media', label: 'Este mes y un mes medio' },
    { value: 'anio', label: 'Este año y el pasado' },
  ]
  const esteMes = mayuscula(MESES_LARGOS[mes - 1])
  const otro = r.otroMes && `${MESES_LARGOS[r.otroMes.mes - 1]}${con === 'mesAnioPasado' ? ` de ${r.otroMes.anio}` : ''}`
  const [ahora, entonces, frase] = {
    semana: ['Esta semana', 'La pasada', 'a estas alturas de la semana pasada'],
    mes: [esteMes, mayuscula(otro ?? ''), ''],
    mesAnioPasado: [esteMes, mayuscula(otro ?? ''), ''],
    media: [esteMes, 'Mes medio', `un mes medio a día ${r.hastaDia}`],
    anio: [String(anio), String(anio - 1), `a estas alturas de ${anio - 1}`],
  }[con]
  const que = frase || (r.hastaDia === 1 ? `el 1 de ${otro}` : `del 1 al ${r.hastaDia} de ${otro}`)
  const porDias = !['semana', 'anio'].includes(con)
  const etiquetas = con === 'semana' ? DIAS : con === 'anio' ? MESES_CORTOS.map(mayuscula)
    : Array.from({ length: Math.max(r.actual.length, r.anterior.length) }, (_, i) => String(i + 1))
  const diferencia = r.llevabas === null ? null : Math.round((r.llevas - r.llevabas) * 100) / 100
  const vacio = !r.llevas && !r.anterior.at(-1)

  const t = chartTheme()
  const linea = { borderWidth: 2, pointRadius: 0, stepped: porDias, cubicInterpolationMode: 'monotone' as const, ...puntoHover() }

  return (
    <WidgetFrame controles={<Menu opciones={opciones} valor={con} onChange={setCon} ariaLabel="Comparar" />}>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : vacio ? (
        <WidgetEmpty message="Sin gastos en ninguna de las dos épocas." />
      ) : (
        <>
          <Cifra valor={r.llevas}>
            {diferencia === null ? 'gastados · entonces aún no apuntabas' : (
              <>
                {diferencia === 0 ? 'Lo mismo' : (
                  <strong style={{ color: colorCifra('subida', diferencia) }}>
                    {formatEur(Math.abs(diferencia))} {diferencia > 0 ? 'más' : 'menos'}
                  </strong>
                )}{' '}
                que {que}
              </>
            )}
          </Cifra>
          <div className={s.lienzo}>
            <div>
              <Line
                key={`${theme}-${con}`}
                plugins={[crosshairPlugin]}
                data={{
                  labels: etiquetas,
                  datasets: [
                    {
                      label: ahora,
                      data: r.actual,
                      borderColor: AZUL,
                      backgroundColor: `${AZUL}1f`,
                      fill: true,
                      ...linea,
                      // Con un solo valor la línea no se vería.
                      pointRadius: r.actual.filter((v) => v !== null).length === 1 ? 4 : 0,
                    },
                    {
                      label: entonces,
                      data: r.anterior,
                      borderColor: t.tick,
                      backgroundColor: t.tick,
                      borderDash: [5, 4],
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
                    legend: { display: false },
                    tooltip: {
                      ...tooltipTheme(),
                      callbacks: {
                        title: (c) => (porDias ? `Hasta el día ${c[0]?.label ?? ''}` : (c[0]?.label ?? '')),
                        label: (c) => ` ${c.dataset.label}: ${formatEur(Number(c.parsed.y))}`,
                      },
                    },
                  },
                  scales: {
                    x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 12, maxRotation: 0 } },
                    y: {
                      beginAtZero: true,
                      border: { display: false },
                      grid: { color: t.grid },
                      ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => formatEur(Number(v), false) },
                    },
                  },
                }}
              />
            </div>
          </div>
          <div className={s.leyenda}>
            <span><i style={{ background: AZUL }} />{ahora}</span>
            <span><i style={{ background: 'var(--tx2)' }} />{entonces}</span>
          </div>
        </>
      )}
    </WidgetFrame>
  )
}
