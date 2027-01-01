import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bar } from 'react-chartjs-2'
import { useTheme } from '@/context/ThemeContext'
import { useCategorias, useMovimientos } from '@/hooks/useFinance'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import { TIPO_LABEL } from '@/components/cuentas/tiposMovimiento'
import ListaMovil from '@/components/movimientos/ListaMovil'
import IconoCategoria from '@/components/ui/IconoCategoria'
import EmptyState from '@/components/ui/EmptyState'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import { apiErrorMessage } from '@/lib/api'
import { PALETTE, chartTheme, tooltipTheme } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import {
  VERBO,
  claveMes,
  mediaMensual,
  mesDe,
  primerMes,
  totalesPorMes,
  type Mes,
} from '@/lib/gastos'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import { MESES_CORTOS, MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import type { Movimiento, TotalDia } from '@/types/api'
import Cabecera from '@/components/layout/Cabecera'
import f from './Movimientos.module.css'
import l from '@/components/movimientos/Movimientos.module.css'
import s from './Categoria.module.css'

const MESES = 12
const TIPOS = ['GASTO', 'INGRESO', 'INVERSION'] as const
const POR_PAGINA = 50
const largo = ({ anio, mes }: Mes) => `${mayuscula(MESES_LARGOS[mes - 1])} ${anio}`

/** Cuántos y cuánto por día, para las cabeceras de la lista. */
function totalesPorDia(movs: Movimiento[]): Map<string, TotalDia> {
  const dias = new Map<string, TotalDia>()
  for (const m of movs) {
    const d = dias.get(m.fechaTransaccion) ?? { fecha: m.fechaTransaccion, movimientos: 0, total: 0 }
    dias.set(m.fechaTransaccion, { ...d, movimientos: d.movimientos + 1, total: Number(d.total) + Number(m.propio ?? m.importe) })
  }
  return dias
}

/** Una categoría: cuánto se va en ella cada mes y en qué movimientos. */
export default function Categoria() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { theme } = useTheme()
  const categorias = useCategorias()
  const movimientos = useMovimientos()
  // 'YYYY-MM' elegido en las barras; vacío = los doce meses.
  const [elegido, setElegido] = useState('')
  const [pagina, setPagina] = useState(0)
  const [abierto, setAbierto] = useState<Movimiento | null>(null)
  const zonaRef = useRef<HTMLDivElement>(null)

  const error = categorias.error ?? movimientos.error
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!categorias.data || !movimientos.data)
    return (
      <div className="card">
        <Skeleton width={220} height={30} />
        <Skeleton width="100%" height={200} style={{ marginTop: 14 }} />
      </div>
    )

  const categoria = categorias.data.find((c) => c.id === id)
  if (!categoria)
    return (
      <EmptyState
        message="Esta categoría ya no existe."
        actionLabel="Ver los movimientos"
        onAction={() => navigate('/movimientos')}
      />
    )

  function cambiarPagina(n: number) {
    setPagina(n)
    if (zonaRef.current) zonaRef.current.scrollTop = 0
  }
  function elegirMes(clave: string) {
    setElegido(clave)
    cambiarPagina(0)
  }

  const propios = movimientos.data.filter((m) => m.categoriaId === id)
  const hoy = new Date()
  const meses = totalesPorMes(propios, mesDe(hoy), MESES)
  const claves = meses.map((m) => claveMes(m.mes))
  const media = mediaMensual(meses, primerMes(movimientos.data), hoy)
  const color = categoria.color ?? PALETTE[0]

  const lista = propios
    .filter((m) => {
      const clave = m.fechaTransaccion?.slice(0, 7) ?? ''
      return elegido ? clave === elegido : claves.includes(clave)
    })
    .sort((a, b) => b.fechaTransaccion.localeCompare(a.fechaTransaccion) || b.id - a.id)
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  // Al borrar o mover el último de la última página, esa página deja de existir.
  const actual = Math.min(pagina, paginas - 1)
  const visibles = lista.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA)
  const mesElegido = meses.find((m) => claveMes(m.mes) === elegido)?.mes

  const cifras: [string, string][] = [
    ['Este mes', formatEur(meses[MESES - 1].total)],
    ['Media al mes', formatEur(media)],
    ['Últimos 12 meses', formatEur(meses.reduce((a, m) => a + m.total, 0))],
    ['Movimientos', String(propios.length)],
  ]
  const t = chartTheme()

  return (
    <div className="pantalla-fija">
      <Cabecera titulo={(
        <>
          <IconoCategoria icono={categoria.icono} color={color} punto={s.punto} />
          <span>{categoria.nombre} <small className={s.tipo}>{TIPO_LABEL[categoria.tipo]}</small></span>
        </>
      )}>
        <button type="button" className={f.btnGhost} onClick={() => navigate(-1)}>
          ‹ Volver
        </button>
        <div className={s.otra}>
          <Select
            value={String(id)}
            buscable
            options={TIPOS.flatMap((tipo) =>
              opcionesCategoria(
                categorias.data.filter((c) => c.tipo === tipo),
                (c) => String(c.id),
                (c) => c.nombre,
                TIPO_LABEL[tipo],
              ),
            )}
            onChange={(v) => {
              elegirMes('')
              navigate(`/categorias/${v}`, { replace: true })
            }}
            ariaLabel="Ver otra categoría"
          />
        </div>
      </Cabecera>

      <div className={`card ${s.resumen}`}>
        <dl className={s.cifras}>
          {cifras.map(([nombre, valor]) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
        <div className={s.grafico}>
          <Bar
            key={theme}
            aria-label={`${VERBO[categoria.tipo]} en ${categoria.nombre} por mes`}
            data={{
              labels: meses.map(({ mes }) => `${MESES_CORTOS[mes.mes - 1]} ${String(mes.anio).slice(2)}`),
              datasets: [
                {
                  data: meses.map((m) => m.total),
                  backgroundColor: claves.map((c) => (!elegido || c === elegido ? color : `${color}55`)),
                  borderRadius: 4,
                  maxBarThickness: 46,
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              // Vale con pulsar la columna, sin acertar en la barra.
              interaction: { mode: 'index', intersect: false },
              onClick: (_, puntos) => {
                const clave = puntos[0] && claves[puntos[0].index]
                if (clave) elegirMes(clave === elegido ? '' : clave)
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  ...tooltipTheme(),
                  displayColors: false,
                  callbacks: {
                    title: (c) => (c[0] ? largo(meses[c[0].dataIndex].mes) : ''),
                    label: (c) => formatEur(Number(c.parsed.y)),
                  },
                },
              },
              scales: {
                x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 10 }, maxRotation: 0 } },
                y: {
                  beginAtZero: true,
                  grid: { color: t.grid },
                  ticks: { color: t.tick, font: { size: 10 }, maxTicksLimit: 5, callback: (v) => formatEur(Number(v), false) },
                },
              },
            }}
          />
        </div>
      </div>

      <div className={`card ${l.lista} pantalla-cuerpo`}>
        <div className={s.cabezaLista}>
          <div className="sec-title" style={{ marginBottom: 0 }}>
            {mesElegido ? largo(mesElegido) : 'Últimos 12 meses'} · {lista.length}{' '}
            {lista.length === 1 ? 'movimiento' : 'movimientos'}
          </div>
          <div className={s.otra}>
            <Select
              value={elegido}
              options={[
                { value: '', label: 'Los 12 meses' },
                ...[...meses].reverse().map(({ mes }) => ({ value: claveMes(mes), label: largo(mes) })),
              ]}
              onChange={elegirMes}
              ariaLabel="Mes"
            />
          </div>
        </div>
        <div ref={zonaRef} className={`pantalla-scroll ${s.zona}`}>
          {visibles.length === 0 ? (
            <p className={f.empty}>No hay movimientos en estas fechas.</p>
          ) : (
            <ListaMovil
              filas={visibles}
              dias={totalesPorDia(lista)}
              porDia
              todas
              marcando={false}
              marcados={new Set()}
              onMarcar={() => {}}
              onAbrir={setAbierto}
            />
          )}
        </div>
        {paginas > 1 && (
          <div className={l.pie}>
            <div className={l.paginas}>
              <button type="button" className={f.btnGhost} disabled={actual === 0} onClick={() => cambiarPagina(actual - 1)}>
                Anterior
              </button>
              <span>
                Página {actual + 1} de {paginas}
              </span>
              <button
                type="button"
                className={f.btnGhost}
                disabled={actual >= paginas - 1}
                onClick={() => cambiarPagina(actual + 1)}
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {abierto && <MovimientoModal movimiento={abierto} onClose={() => setAbierto(null)} />}
    </div>
  )
}
