import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useGastosCategoria, useIngresosPorCategoria } from '@/hooks/useFinance'
import { PALETTE } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './FlujoCaja.module.css'

type Parte = { nombre: string; total: number; color: string }

const suma = (partes: Parte[]) => partes.reduce((a, p) => a + p.total, 0)

/** De mayor a menor, con las pequeñas juntas para que quepan. */
function preparar(
  datos: { categoria: string; color: string | null; total: number }[] | undefined,
  max: number,
): Parte[] {
  const partes = (datos ?? [])
    .map((d) => ({ nombre: d.categoria, total: Number(d.total || 0), color: d.color }))
    .filter((d) => d.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((d, i) => ({ ...d, color: d.color ?? PALETTE[i % PALETTE.length] }))
  if (partes.length <= max) return partes
  const resto = partes.slice(max - 1)
  return [
    ...partes.slice(0, max - 1),
    { nombre: `Otras ${resto.length}`, total: suma(resto), color: 'var(--tx3)' },
  ]
}

function Barras({ titulo, partes }: { titulo: string; partes: Parte[] }) {
  const total = suma(partes)
  const maximo = Math.max(...partes.map((p) => p.total), 0)
  return (
    <section className={s.bloque}>
      <h3>
        {titulo} <span>{formatEur(total, true)}</span>
      </h3>
      {partes.length === 0 && <p>Sin {titulo.toLowerCase()} en este periodo.</p>}
      <ul>
        {partes.map((p) => (
          <li key={p.nombre}>
            <span>{p.nombre}</span>
            <b>{formatEur(p.total, true)}</b>
            <small>{formatPct((p.total / total) * 100)}</small>
            <i style={{ width: `${(p.total / maximo) * 100}%`, background: p.color }} />
          </li>
        ))}
      </ul>
    </section>
  )
}

const ALTO = 300
const HUECO = 10

/** De dónde viene el dinero (izquierda) y a dónde va (derecha). */
function Reparto({ ingresos, gastos }: { ingresos: Parte[]; gastos: Parte[] }) {
  const ahorro = suma(ingresos) - suma(gastos)
  const entra = ahorro < 0
    ? [...ingresos, { nombre: 'Sale de tus ahorros', total: -ahorro, color: 'var(--tx3)' }]
    : ingresos
  const sale = ahorro > 0 ? [...gastos, { nombre: 'Ahorro', total: ahorro, color: 'var(--teal)' }] : gastos
  const total = suma(entra)
  // Misma escala a los dos lados: la que deja sitio a los huecos del lado con más partes.
  const escala = ALTO / total
  const altoSvg = ALTO + Math.max(entra.length, sale.length) * (HUECO + 14)

  function lado(partes: Parte[], izquierda: boolean) {
    const libre = altoSvg - ALTO
    const hueco = libre / partes.length
    const x = izquierda ? 150 : 490
    let y = hueco / 2
    let centro = (altoSvg - ALTO) / 2
    return partes.map((p) => {
      const h = Math.max(p.total * escala, 1.5)
      const [y0, c0] = [y, centro]
      y += h + hueco
      centro += p.total * escala
      const [x1, x2] = izquierda ? [x + 8, 316] : [324, x]
      const [a, b] = izquierda ? [y0, c0] : [c0, y0]
      const medio = (x1 + x2) / 2
      return (
        <g key={p.nombre}>
          <path
            d={`M${x1} ${a}C${medio} ${a} ${medio} ${b} ${x2} ${b}V${b + h}C${medio} ${b + h} ${medio} ${a + h} ${x1} ${a + h}Z`}
            style={{ fill: p.color }}
            opacity={0.3}
          />
          <rect x={x} y={y0} width={8} height={h} rx={2} style={{ fill: p.color }} />
          <text x={izquierda ? x - 8 : x + 16} y={y0 + h / 2} textAnchor={izquierda ? 'end' : 'start'}>
            <tspan>{p.nombre.length > 20 ? `${p.nombre.slice(0, 19)}…` : p.nombre}</tspan>
            <tspan className={s.cifra} x={izquierda ? x - 8 : x + 16} dy={14}>
              {formatEur(p.total, true)}
            </tspan>
          </text>
        </g>
      )
    })
  }

  return (
    <svg
      className={s.reparto}
      viewBox={`0 0 640 ${altoSvg}`}
      role="img"
      aria-label={`Entran ${formatEur(suma(ingresos))} y salen ${formatEur(suma(gastos))}. El detalle está en la vista Barras.`}
    >
      {lado(entra, true)}
      {lado(sale, false)}
      <rect x={316} y={(altoSvg - ALTO) / 2} width={8} height={ALTO} rx={2} style={{ fill: 'var(--tx2)' }} />
    </svg>
  )
}

/** Ventana «Ver en qué»: ingresos y gastos de un mes (1-12) o de todo el año, por categoría. */
export default function DesgloseFlujo({ anio, mes, onClose }: { anio: number; mes: number | null; onClose: () => void }) {
  const [vista, setVista] = useState<'barras' | 'reparto'>('barras')
  const params = { anio, mes: mes ?? undefined }
  const gastos = useGastosCategoria(params)
  const ingresos = useIngresosPorCategoria(params)
  // Mientras llega el periodo pedido, la caché devuelve el anterior: no enseñarlo como si fuera este.
  const cargando = gastos.isPending || ingresos.isPending || gastos.isPlaceholderData || ingresos.isPlaceholderData

  const max = vista === 'reparto' ? 7 : Infinity
  const listaGastos = preparar(gastos.data, max)
  const listaIngresos = preparar(ingresos.data, max)
  const hayDatos = listaGastos.length + listaIngresos.length > 0

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={720}
      title={mes === null ? `Flujo de caja de ${anio}` : `${mayuscula(MESES_LARGOS[mes - 1])} ${anio}`}
      footer={
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {gastos.isError || ingresos.isError ? (
        <WidgetError />
      ) : cargando ? (
        <WidgetLoading />
      ) : !hayDatos ? (
        <p>No hay ingresos ni gastos en este periodo.</p>
      ) : (
        <>
          <Tabs
            className={s.vistas}
            value={vista}
            onChange={setVista}
            options={[
              { value: 'barras', label: 'Barras' },
              { value: 'reparto', label: 'Reparto' },
            ]}
          />
          {vista === 'reparto' ? (
            <Reparto ingresos={listaIngresos} gastos={listaGastos} />
          ) : (
            <div className={s.columnas}>
              <Barras titulo="Ingresos" partes={listaIngresos} />
              <Barras titulo="Gastos" partes={listaGastos} />
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
