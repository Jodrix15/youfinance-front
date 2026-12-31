import { useState } from 'react'
import { Bar, Doughnut } from 'react-chartjs-2'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { cambio, enumerar, fechaCorta } from '@/components/patrimonio/comun'
import { Tabs } from '@/components/ui/Tabs'
import { useTheme } from '@/context/ThemeContext'
import { usePatrimonioEvolucion } from '@/hooks/useFinance'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { chartTheme, hoverIndex, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import type { EvolucionPatrimonio, RangoPatrimonio } from '@/types/api'
import { Menu, type OpcionMenu } from './Desplegable'
import { agrupar, cierres, PERIODOS, trocear, type Agrupacion, type Fila, type Grupo } from './cartera'
import { ICONO } from './iconos'
import s from './Cartera.module.css'

type Pestana = 'evolucion' | 'reparto' | 'plusvalia'

const TIPOS = {
  evolucion: [
    { value: 'linea', label: 'Línea', detalle: 'El valor, día a día', icono: ICONO.linea },
    { value: 'barras', label: 'Barras', detalle: 'El valor al cerrar cada mes', icono: ICONO.barras },
  ],
  reparto: [
    { value: 'tarta', label: 'Tarta', detalle: 'El peso de cada parte', icono: ICONO.tarta },
    { value: 'filas', label: 'Barras', detalle: 'De mayor a menor', icono: ICONO.filas },
    { value: 'mosaico', label: 'Mosaico', detalle: 'Cada parte, según su tamaño', icono: ICONO.mosaico },
  ],
  plusvalia: [
    { value: 'euros', label: 'En dinero', detalle: 'Cuánto ganas o pierdes', icono: ICONO.filas },
    { value: 'pct', label: 'En porcentaje', detalle: 'Cuánto rinde cada parte', icono: ICONO.porcentaje },
  ],
} satisfies Record<Pestana, OpcionMenu<string>[]>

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
  const [pestana, setPestana] = useState<Pestana>('evolucion')
  const [tipos, setTipos] = useState<Record<Pestana, string>>({ evolucion: 'linea', reparto: 'tarta', plusvalia: 'euros' })
  const [reparto, setReparto] = useState<Agrupacion>('categoria')
  const [plusvalia, setPlusvalia] = useState<Agrupacion>('categoria')
  const tipo = tipos[pestana]

  return (
    <section className={`card ${s.graficos}`} aria-label="Gráficos">
      <div className={s.barra}>
        <Tabs<Pestana>
          className={s.pestanas}
          value={pestana}
          onChange={setPestana}
          options={[
            { value: 'evolucion', label: 'Evolución' },
            { value: 'reparto', label: 'Reparto' },
            { value: 'plusvalia', label: 'Plusvalía' },
          ]}
        />
        <Menu
          opciones={TIPOS[pestana] as OpcionMenu<string>[]}
          valor={tipo}
          onChange={(v) => setTipos((t) => ({ ...t, [pestana]: v }))}
          ariaLabel="Tipo de gráfico"
        />
        {pestana === 'evolucion' && (
          <Menu opciones={PERIODOS} valor={periodo} onChange={onPeriodo} ariaLabel="Periodo" icono={ICONO.calendario} />
        )}
        {pestana === 'reparto' && (
          <Menu opciones={POR} valor={reparto} onChange={setReparto} ariaLabel="Agrupar el reparto" icono={ICONO.agrupar} />
        )}
        {pestana === 'plusvalia' && (
          <Menu
            opciones={[...POR, { value: 'no', label: 'Por activo' }]}
            valor={plusvalia}
            onChange={setPlusvalia}
            ariaLabel="Agrupar la plusvalía"
            icono={ICONO.agrupar}
          />
        )}
      </div>
      {pestana === 'evolucion' && <Evolucion valor={valor} claves={claves} periodo={periodo} barras={tipo === 'barras'} />}
      {pestana === 'reparto' && <Reparto grupos={agrupar(filas, reparto)} tipo={tipo} titulo={reparto === 'cuenta' ? 'Cuenta' : 'Categoría'} />}
      {pestana === 'plusvalia' && <Plusvalia grupos={agrupar(filas.filter((f) => f.posicion), plusvalia)} pct={tipo === 'pct'} />}
    </section>
  )
}

function Evolucion({ valor, claves, periodo, barras }: { valor: number; claves: string[]; periodo: RangoPatrimonio; barras: boolean }) {
  const { data: ev, isError } = usePatrimonioEvolucion(periodo, 'AUTO', claves)
  const frase = PERIODOS.find((p) => p.value === periodo)!.frase
  return (
    <>
      <div className={s.resultado}>
        <b>{formatEur(valor)}</b>
        {ev && <CambioTexto cambio={cambio(ev, ev.total, frase)} completo />}
      </div>
      <div className={s.lienzo}>
        {ev && (barras
          ? <BarrasEvolucion ev={ev} periodo={periodo} />
          : <GraficoEvolucion fechas={ev.fechas} series={[{ nombre: 'Valor', valores: ev.total, color: AZUL, area: true }]} />)}
      </div>
      <p className={s.nota}>
        {isError ? 'No se ha podido cargar la evolución. ' : ''}Incluye lo que has aportado y retirado.
        {ev && ev.faltan.length > 0 && ` Los huecos son días en los que no se sabe cuánto había en ${enumerar(ev.faltan)}.`}
      </p>
    </>
  )
}

function BarrasEvolucion({ ev, periodo }: { ev: EvolucionPatrimonio; periodo: RangoPatrimonio }) {
  const { theme } = useTheme()
  const t = chartTheme()
  const puntos = cierres(ev.fechas, ev.total, periodo)
  return (
    <Bar
      key={theme}
      data={{
        labels: puntos.map((p) => fechaCorta(p.fecha)),
        datasets: [{ label: 'Valor', data: puntos.map((p) => p.valor), backgroundColor: AZUL, borderRadius: 4, maxBarThickness: 46 }],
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
              label: (c) => ` Valor: ${formatEur(Number(c.parsed.y))}`,
              afterLabel: (c) => {
                const [antes, ahora] = [puntos[c.dataIndex - 1]?.valor, puntos[c.dataIndex].valor]
                if (antes == null || ahora == null) return ''
                const dif = Number(ahora) - Number(antes)
                return ` Cambio: ${dif > 0 ? '+' : ''}${formatEur(dif)}`
              },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 }, maxRotation: 0 } },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: t.grid },
            ticks: { color: t.tick, font: { size: 11 }, maxTicksLimit: 6, callback: (v) => formatEur(Number(v), false) },
          },
        },
      }}
    />
  )
}

function Reparto({ grupos: todos, tipo, titulo }: { grupos: Grupo[]; tipo: string; titulo: string }) {
  const { theme } = useTheme()
  const movil = useIsMobile()
  // Un descubierto no tiene trozo que pintar.
  const grupos = todos.filter((g) => g.valor > 0)
  const total = grupos.reduce((a, g) => a + g.valor, 0)
  const peso = (g: Grupo) => (g.valor / total) * 100
  if (total === 0) return <p className={s.nota}>Todavía no hay nada que repartir.</p>

  if (tipo === 'filas') {
    const orden = [...grupos].sort((a, b) => b.valor - a.valor)
    return (
      <div className={s.lineas}>
        {orden.map((g) => (
          <div key={g.clave} className={s.linea}>
            <span>{g.nombre}</span>
            <span className={s.pista}>
              <i style={{ left: 0, width: `${(g.valor / orden[0].valor) * 100}%`, background: g.color }} />
            </span>
            <b>{formatEur(g.valor)} <small>{formatPct(peso(g))}</small></b>
          </div>
        ))}
      </div>
    )
  }

  if (tipo === 'mosaico') {
    // Medidas aproximadas: solo deciden la forma de los trozos y qué texto cabe.
    const [ancho, alto] = movil ? [330, 270] : [900, 270]
    const trozos = trocear([...grupos].sort((a, b) => b.valor - a.valor), 0, 0, ancho, alto)
    return (
      <div className={s.mosaico}>
        {trozos.map(({ dato: g, ...z }) => (
          <div
            key={g.clave}
            title={`${g.nombre}: ${formatEur(g.valor)} (${formatPct(peso(g))})`}
            style={{
              left: `${(z.x / ancho) * 100}%`,
              top: `${(z.y / alto) * 100}%`,
              width: `calc(${(z.ancho / ancho) * 100}% - 3px)`,
              height: `calc(${(z.alto / alto) * 100}% - 3px)`,
              ['--c' as string]: g.color,
            }}
          >
            {z.ancho >= 50 && z.alto >= 26 && <b>{g.nombre}</b>}
            {z.ancho >= 80 && z.alto >= 50 && (
              <span>{formatPct(peso(g))}{z.ancho > 170 && ` · ${formatEur(g.valor)}`}</span>
            )}
          </div>
        ))}
      </div>
    )
  }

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
                <span className={g.dinero > 0 ? s.sube : g.dinero < 0 ? s.baja : undefined}>{pct ? tanto : dinero}</span>{' '}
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
