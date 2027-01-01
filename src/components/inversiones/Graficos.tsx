import { useState } from 'react'
import { Doughnut } from 'react-chartjs-2'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { cambio, enumerar, fechaCorta } from '@/components/patrimonio/comun'
import { useTheme } from '@/context/ThemeContext'
import { useEvolucionRendimiento, usePatrimonioEvolucion, useRendimientoInversion } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { chartTheme, tooltipTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import type { RangoPatrimonio } from '@/types/api'
import { hoyISO } from '@/lib/fecha'
import Desplegable, { Menu, type OpcionMenu } from './Desplegable'
import Rendimiento, { EmpiezaHoy, type PrimerDia } from './Rendimiento'
import { agrupar, agruparReparto, conSigno, PERIODOS, SIN_INDICAR, type Agrupacion, type AgrupacionReparto, type Fila, type Grupo } from './cartera'
import { ICONO } from './iconos'
import s from './Cartera.module.css'

type Grafico = 'evolucion' | 'reparto' | 'plusvalia' | 'rendimiento'
type Unidad = 'euros' | 'pct'

const GRAFICOS: OpcionMenu<Grafico>[] = [
  { value: 'evolucion', label: 'Evolución', detalle: 'Cómo ha ido en el tiempo', icono: ICONO.linea },
  { value: 'reparto', label: 'Reparto', detalle: 'Dónde está tu dinero', icono: ICONO.tarta },
  { value: 'plusvalia', label: 'Plusvalía', detalle: 'Cuánto gana cada parte', icono: ICONO.filas },
  { value: 'rendimiento', label: 'Rendimiento', detalle: 'Cada mes y cada año', icono: ICONO.barras },
]
const UNIDADES: OpcionMenu<Unidad>[] = [
  { value: 'euros', label: 'En euros', detalle: 'Cuánto ganas o pierdes', icono: ICONO.euro },
  { value: 'pct', label: 'En porcentaje', detalle: 'Cuánto rinde cada parte', icono: ICONO.porcentaje },
]
const UNIDADES_EVOLUCION: OpcionMenu<Unidad>[] = [
  { ...UNIDADES[0], detalle: 'Lo que tienes' },
  { ...UNIDADES[1], detalle: 'Lo que han rendido tus inversiones' },
]
const FORMAS: OpcionMenu<'barras' | 'calor'>[] = [
  { value: 'barras', label: 'Barras', detalle: 'Cada año, o cada mes de un año', icono: ICONO.barras },
  { value: 'calor', label: 'Mapa de calor', detalle: 'Todos los meses de un vistazo', icono: ICONO.cuadros },
]
const POR: OpcionMenu<'cuenta' | 'categoria'>[] = [
  { value: 'cuenta', label: 'Por cuenta' },
  { value: 'categoria', label: 'Por categoría' },
]
const POR_REPARTO: (OpcionMenu<AgrupacionReparto> & { titulo: string })[] = [
  { value: 'cuenta', label: 'Por cuenta', titulo: 'Cuenta' },
  { value: 'categoria', label: 'Por categoría', titulo: 'Categoría' },
  { value: 'no', label: 'Por activo', titulo: 'Activo' },
  { value: 'divisa', label: 'Por divisa', titulo: 'Divisa' },
  { value: 'zona', label: 'Por zona', titulo: 'Zona' },
  { value: 'sector', label: 'Por sector', titulo: 'Sector' },
]
const AZUL = '#2f81f7'

/** `claves`: lo que se mira, como lo pide el historial del patrimonio; `cuentas`, como lo pide Inversiones (vacío = todas). */
export default function Graficos({
  filas,
  valor,
  claves,
  cuentas,
  primerDia,
  periodo,
  onPeriodo,
}: {
  filas: Fila[]
  valor: number
  claves: string[]
  cuentas: number[]
  primerDia: PrimerDia
  periodo: RangoPatrimonio
  onPeriodo: (p: RangoPatrimonio) => void
}) {
  const [grafico, setGrafico] = useState<Grafico>('evolucion')
  const [unidad, setUnidad] = useState<Unidad>('euros')
  const [unidadEvolucion, setUnidadEvolucion] = useState<Unidad>('euros')
  const [reparto, setReparto] = useState<AgrupacionReparto>('categoria')
  /** Parte del reparto que se ha abierto, y categorías que se han quitado de él. */
  const [parte, setParte] = useState<string | null>(null)
  const [sin, setSin] = useState<string[]>([])
  const [forma, setForma] = useState<'barras' | 'calor'>('barras')
  const [anio, setAnio] = useState<number | null>(null)
  const rendimiento = useRendimientoInversion(anio, cuentas, grafico === 'rendimiento')
  const categorias = [...new Set(filas.map((f) => f.categoria))]
  const quitadas = sin.filter((c) => categorias.includes(c))
  const [plusvalia, setPlusvalia] = useState<Agrupacion>('categoria')

  return (
    <section className={`card ${s.graficos}`} aria-label="Gráficos">
      <div className={s.barra}>
        <div className={s.elegir}>
          <Menu opciones={GRAFICOS} valor={grafico} onChange={setGrafico} ariaLabel="Gráfico" />
        </div>
        {grafico === 'evolucion' && (
          <>
            <Menu opciones={UNIDADES_EVOLUCION} valor={unidadEvolucion} onChange={setUnidadEvolucion} ariaLabel="Unidad" />
            <Menu opciones={PERIODOS} valor={periodo} onChange={onPeriodo} ariaLabel="Periodo" icono={ICONO.calendario} />
          </>
        )}
        {grafico === 'reparto' && (
          <>
            {categorias.length > 1 && (
              <Desplegable boton={quitadas.length ? `Categorías (${categorias.length - quitadas.length})` : 'Categorías'} icono={ICONO.filtro} ariaLabel="Filtrar el reparto">
                {() => (
                  <div className={s.filtro}>
                    {categorias.map((c) => (
                      <label key={c}>
                        <input
                          type="checkbox"
                          checked={!quitadas.includes(c)}
                          // Siempre queda una: sin ninguna no hay reparto.
                          disabled={!quitadas.includes(c) && quitadas.length === categorias.length - 1}
                          onChange={(e) => setSin(e.target.checked ? quitadas.filter((x) => x !== c) : [...quitadas, c])}
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                )}
              </Desplegable>
            )}
            <Menu
              opciones={POR_REPARTO}
              valor={reparto}
              onChange={(v) => { setReparto(v); setParte(null) }}
              ariaLabel="Agrupar el reparto"
              icono={ICONO.agrupar}
            />
          </>
        )}
        {grafico === 'rendimiento' && (
          <>
            <Menu opciones={FORMAS} valor={forma} onChange={setForma} ariaLabel="Tipo de gráfico" />
            <Menu
              opciones={[
                { value: 'todo', label: 'Todo' },
                ...(rendimiento.data?.anios ?? []).map((a) => ({ value: String(a.anio), label: String(a.anio) })).reverse(),
              ]}
              valor={anio == null ? 'todo' : String(anio)}
              onChange={(v) => setAnio(v === 'todo' ? null : Number(v))}
              ariaLabel="Periodo"
              icono={ICONO.calendario}
            />
          </>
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
      {grafico === 'evolucion' && (unidadEvolucion === 'euros'
        ? <Evolucion valor={valor} claves={claves} periodo={periodo} />
        : <EvolucionPct cuentas={cuentas} periodo={periodo} />)}
      {grafico === 'reparto' && (
        <Reparto filas={filas.filter((f) => !quitadas.includes(f.categoria))} filtrado={quitadas.length > 0} por={reparto} parte={parte} onParte={setParte} />
      )}
      {grafico === 'rendimiento' && (rendimiento.isError
        ? <p className={s.nota}>No se ha podido cargar el rendimiento.</p>
        : rendimiento.data && <Rendimiento datos={rendimiento.data} primerDia={primerDia} anio={anio} calor={forma === 'calor'} />)}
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

/** Lo que han rendido las posiciones: aportar o retirar no mueve la línea. */
function EvolucionPct({ cuentas, periodo }: { cuentas: number[]; periodo: RangoPatrimonio }) {
  const { data: ev, isError } = useEvolucionRendimiento(periodo, cuentas)
  if (isError) return <p className={s.nota}>No se ha podido cargar la evolución.</p>
  if (!ev) return <div className={s.lienzo} />
  if (ev.fechas.length === 0) return <div className={s.vacio}>Todavía no hay posiciones de las que calcular el rendimiento.</div>
  if (ev.fechas[0] >= hoyISO()) return <EmpiezaHoy />
  const final = Number(ev.valores[ev.valores.length - 1])
  return (
    <>
      <div className={s.resultado}>
        <b>{conSigno(final, formatPct(final))}</b>
        <span className={s.nota}>
          <span style={{ color: colorCifra('signo', ev.ganado) }}>{conSigno(ev.ganado, formatEur(ev.ganado))}</span> ganado{' '}
          {ev.fechas[0] > ev.inicioPedido ? `desde el ${fechaCorta(ev.fechas[0])}` : PERIODOS.find((p) => p.value === periodo)!.frase}
        </span>
      </div>
      <div className={s.lienzo}>
        <GraficoEvolucion unidad="pct" fechas={ev.fechas} series={[{ nombre: 'Rentabilidad', valores: ev.valores, color: AZUL, area: true }]} />
      </div>
      <p className={s.nota}>Lo que han rendido tus inversiones, sin el efectivo. Aportar o retirar dinero no mueve la línea.</p>
    </>
  )
}

function Reparto({ filas, filtrado, por, parte, onParte }: {
  filas: Fila[]
  filtrado: boolean
  por: AgrupacionReparto
  parte: string | null
  onParte: (clave: string | null) => void
}) {
  const { theme } = useTheme()
  const partes = agruparReparto(filas, por)
  const abierta = partes.find((g) => g.clave === parte)
  const todos = abierta ? agruparReparto(abierta.filas, 'no') : partes
  const titulo = abierta ? 'Activo' : POR_REPARTO.find((o) => o.value === por)!.titulo
  const seAbre = !abierta && por !== 'no'
  const faltan = !abierta && partes.some((g) => g.clave === SIN_INDICAR)
  // Un descubierto no tiene trozo que pintar.
  const grupos = todos.filter((g) => g.valor > 0)
  // Sin redondear cada parte: así el total es el mismo se reparta como se reparta.
  const total = grupos.flatMap((g) => g.filas).reduce((a, f) => a + f.valor, 0)
  const peso = (g: Grupo) => (g.valor / total) * 100
  if (total === 0) return <p className={s.nota}>Todavía no hay nada que repartir.</p>
  const datos = (g: Grupo) => {
    const ganado = g.aportado ? ((sumaPosiciones(g) - g.aportado) / g.aportado) * 100 : null
    return (
      <>
        <span><i className={s.punto} style={{ background: g.color }} />{g.nombre}{seAbre && <span className={s.nada} aria-hidden="true"> ›</span>}</span>
        <span>{formatPct(peso(g))}</span>
        <span>
          <b>{formatEur(g.valor)}</b>
          {ganado != null && <small style={{ color: colorCifra('signo', ganado) }}>{conSigno(ganado, formatPct(ganado))}</small>}
        </span>
      </>
    )
  }

  return (
    <>
    {abierta && (
      <div className={`${s.barra} ${s.volver}`}>
        <button type="button" className={s.suave} onClick={() => onParte(null)}>‹ Volver</button>
        <b>{abierta.nombre}</b>
      </div>
    )}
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
        <div><b>{formatEur(total)}</b><small>{abierta || filtrado ? 'En esta parte' : 'Valor total'}</small></div>
      </div>
      <div>
        <div className={`${s.parte} ${s.parteCabeza}`}><span>{titulo}</span><span>Peso</span><span>Valor y plusvalía</span></div>
        {grupos.map((g) => (seAbre
          ? <button key={g.clave} type="button" className={s.parte} onClick={() => onParte(g.clave)}>{datos(g)}</button>
          : <div key={g.clave} className={s.parte}>{datos(g)}</div>))}
      </div>
    </div>
    {(por === 'divisa' || por === 'zona' || por === 'sector') && (
      <p className={s.nota}>
        {faltan && 'Lo que sale en «Sin indicar» se rellena al abrir cada posición. '}
        Estos datos los pones tú en cada posición, con la ficha del fondo: la app no los conoce.
      </p>
    )}
    </>
  )
}

/** Sin el efectivo, que no gana ni pierde. */
const sumaPosiciones = (g: Grupo) => g.filas.filter((f) => f.posicion).reduce((a, f) => a + f.valor, 0)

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
  return (
    <>
      <div className={s.lineas}>
        {lista.length === 0 && <p className={s.nota}>No hay posiciones.</p>}
        {lista.map((g) => {
          const m = medida(g)
          const largo = max === min ? 0 : (Math.abs(m) / (max - min)) * 100
          const dinero = conSigno(g.dinero, formatEur(g.dinero))
          const tanto = conSigno(g.tanto, formatPct(g.tanto))
          return (
            <div key={g.clave} className={s.linea}>
              <span>{g.nombre}</span>
              <span className={s.pista} data-cero style={{ ['--cero' as string]: `${cero}%` }}>
                <i style={{ left: `${m < 0 ? cero - largo : cero}%`, width: `${largo}%`, background: m < 0 ? 'var(--down)' : 'var(--up)' }} />
              </span>
              <b>
                <span style={{ color: colorCifra('signo', g.dinero) }}>{pct ? tanto : dinero}</span>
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
