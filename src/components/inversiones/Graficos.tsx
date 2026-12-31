import { useState } from 'react'
import { Doughnut } from 'react-chartjs-2'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { cambio, enumerar } from '@/components/patrimonio/comun'
import { useTheme } from '@/context/ThemeContext'
import { usePatrimonioEvolucion } from '@/hooks/useFinance'
import { chartTheme, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import type { RangoPatrimonio } from '@/types/api'
import { Menu, type OpcionMenu } from './Desplegable'
import { agrupar, PERIODOS, type Agrupacion, type Fila, type Grupo } from './cartera'
import { ICONO } from './iconos'
import s from './Cartera.module.css'

type Grafico = 'evolucion' | 'reparto' | 'plusvalia'
type Unidad = 'euros' | 'pct'

const GRAFICOS: OpcionMenu<Grafico>[] = [
  { value: 'evolucion', label: 'Evolución', detalle: 'Cómo ha ido en el tiempo', icono: ICONO.linea },
  { value: 'reparto', label: 'Reparto', detalle: 'Dónde está tu dinero', icono: ICONO.tarta },
  { value: 'plusvalia', label: 'Plusvalía', detalle: 'Cuánto gana cada parte', icono: ICONO.filas },
]
const UNIDADES: OpcionMenu<Unidad>[] = [
  { value: 'euros', label: 'En euros', detalle: 'Cuánto ganas o pierdes', icono: ICONO.euro },
  { value: 'pct', label: 'En porcentaje', detalle: 'Cuánto rinde cada parte', icono: ICONO.porcentaje },
]
const POR: OpcionMenu<Agrupacion>[] = [
  { value: 'cuenta', label: 'Por cuenta' },
  { value: 'categoria', label: 'Por categoría' },
]
const AZUL = '#2f81f7'

/** `claves`: lo que se mira, como lo pide el historial del patrimonio. */
export default function Graficos({
  filas,
  valor,
  claves,
  periodo,
  onPeriodo,
}: {
  filas: Fila[]
  valor: number
  claves: string[]
  periodo: RangoPatrimonio
  onPeriodo: (p: RangoPatrimonio) => void
}) {
  const [grafico, setGrafico] = useState<Grafico>('evolucion')
  const [unidad, setUnidad] = useState<Unidad>('euros')
  const [reparto, setReparto] = useState<Agrupacion>('categoria')
  const [plusvalia, setPlusvalia] = useState<Agrupacion>('categoria')

  return (
    <section className={`card ${s.graficos}`} aria-label="Gráficos">
      <div className={s.barra}>
        <div className={s.elegir}>
          <Menu opciones={GRAFICOS} valor={grafico} onChange={setGrafico} ariaLabel="Gráfico" />
        </div>
        {grafico === 'evolucion' && (
          <Menu opciones={PERIODOS} valor={periodo} onChange={onPeriodo} ariaLabel="Periodo" icono={ICONO.calendario} />
        )}
        {grafico === 'reparto' && (
          <Menu opciones={POR} valor={reparto} onChange={setReparto} ariaLabel="Agrupar el reparto" icono={ICONO.agrupar} />
        )}
        {grafico === 'plusvalia' && (
          <>
            <Menu opciones={UNIDADES} valor={unidad} onChange={setUnidad} ariaLabel="Unidad" />
            <Menu
              opciones={[...POR, { value: 'no', label: 'Por activo' }]}
              valor={plusvalia}
              onChange={setPlusvalia}
              ariaLabel="Agrupar la plusvalía"
              icono={ICONO.agrupar}
            />
          </>
        )}
      </div>
      {grafico === 'evolucion' && <Evolucion valor={valor} claves={claves} periodo={periodo} />}
      {grafico === 'reparto' && <Reparto grupos={agrupar(filas, reparto)} titulo={reparto === 'cuenta' ? 'Cuenta' : 'Categoría'} />}
      {grafico === 'plusvalia' && <Plusvalia grupos={agrupar(filas.filter((f) => f.posicion), plusvalia)} pct={unidad === 'pct'} />}
    </section>
  )
}

function Evolucion({ valor, claves, periodo }: { valor: number; claves: string[]; periodo: RangoPatrimonio }) {
  const { data: ev, isError } = usePatrimonioEvolucion(periodo, 'AUTO', claves)
  const frase = PERIODOS.find((p) => p.value === periodo)!.frase
  return (
    <>
      <div className={s.resultado}>
        <b>{formatEur(valor)}</b>
        {ev && <CambioTexto cambio={cambio(ev, ev.total, frase)} completo />}
      </div>
      <div className={s.lienzo}>
        {ev && <GraficoEvolucion fechas={ev.fechas} series={[{ nombre: 'Valor', valores: ev.total, color: AZUL, area: true }]} />}
      </div>
      <p className={s.nota}>
        {isError ? 'No se ha podido cargar la evolución. ' : ''}Incluye lo que has aportado y retirado.
        {ev && ev.faltan.length > 0 && ` Los huecos son días en los que no se sabe cuánto había en ${enumerar(ev.faltan)}.`}
      </p>
    </>
  )
}

function Reparto({ grupos: todos, titulo }: { grupos: Grupo[]; titulo: string }) {
  const { theme } = useTheme()
  // Un descubierto no tiene trozo que pintar.
  const grupos = todos.filter((g) => g.valor > 0)
  const total = grupos.reduce((a, g) => a + g.valor, 0)
  const peso = (g: Grupo) => (g.valor / total) * 100
  if (total === 0) return <p className={s.nota}>Todavía no hay nada que repartir.</p>

  return (
    <div className={s.tarta}>
      <div className={s.rosco}>
        <Doughnut
          key={theme}
          data={{
            labels: grupos.map((g) => g.nombre),
            datasets: [{
              data: grupos.map((g) => g.valor),
              backgroundColor: grupos.map((g) => g.color),
              borderColor: chartTheme().border,
              borderWidth: 2,
            }],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            cutout: '72%',
            plugins: {
              legend: { display: false },
              tooltip: {
                ...tooltipTheme(),
                callbacks: { label: (c) => ` ${formatEur(c.parsed)} · ${formatPct(peso(grupos[c.dataIndex]))}` },
              },
            },
          }}
        />
        <div><b>{formatEur(total)}</b><small>Valor total</small></div>
      </div>
      <div>
        <div className={`${s.parte} ${s.parteCabeza}`}><span>{titulo}</span><span>Peso</span><span>Valor</span></div>
        {grupos.map((g) => (
          <div key={g.clave} className={s.parte}>
            <span><i className={s.punto} style={{ background: g.color }} />{g.nombre}</span>
            <span>{formatPct(peso(g))}</span>
            <b>{formatEur(g.valor)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

function Plusvalia({ grupos, pct }: { grupos: Grupo[]; pct: boolean }) {
  const lista = grupos
    .map((g) => {
      const dinero = Math.round((g.valor - g.aportado) * 100) / 100
      return { ...g, dinero, tanto: g.aportado ? (dinero / g.aportado) * 100 : 0 }
    })
    .sort((a, b) => (pct ? b.tanto - a.tanto : b.dinero - a.dinero))
  const medida = (g: (typeof lista)[number]) => (pct ? g.tanto : g.dinero)
  const min = Math.min(0, ...lista.map(medida))
  const max = Math.max(0, ...lista.map(medida))
  const cero = max === min ? 0 : (-min / (max - min)) * 100
  const signo = (n: number, texto: string) => (n > 0 ? `+${texto}` : texto)
  return (
    <>
      <div className={s.lineas}>
        {lista.length === 0 && <p className={s.nota}>No hay posiciones.</p>}
        {lista.map((g) => {
          const m = medida(g)
          const largo = max === min ? 0 : (Math.abs(m) / (max - min)) * 100
          const dinero = signo(g.dinero, formatEur(g.dinero))
          const tanto = signo(g.tanto, formatPct(g.tanto))
          return (
            <div key={g.clave} className={s.linea}>
              <span>{g.nombre}</span>
              <span className={s.pista} data-cero style={{ ['--cero' as string]: `${cero}%` }}>
                <i style={{ left: `${m < 0 ? cero - largo : cero}%`, width: `${largo}%`, background: m < 0 ? 'var(--down)' : 'var(--up)' }} />
              </span>
              <b>
                <span className={g.dinero > 0 ? s.sube : g.dinero < 0 ? s.baja : undefined}>{pct ? tanto : dinero}</span>
                <small>{pct ? dinero : tanto}</small>
              </b>
            </div>
          )
        })}
      </div>
      <p className={s.nota}>De lo que tienes ahora: no cuenta lo ya vendido ni los intereses cobrados.</p>
    </>
  )
}
