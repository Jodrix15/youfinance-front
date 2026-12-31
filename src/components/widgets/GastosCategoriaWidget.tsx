import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGastosCategoria, useMovimientos } from '@/hooks/useFinance'
import { PALETTE } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import { diaDeCorte, gastoPorCategoria, sumarMeses } from '@/lib/gastos'
import { DonutChart } from '@/components/ui/DonutChart'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './GastosCategoriaWidget.module.css'

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const sum = (arr: number[]) => arr.reduce((a, b) => a + Number(b || 0), 0)

const corta: React.CSSProperties = {
  color: 'var(--tx1)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

/** Lleva a la página de la categoría. «Otros» son gastos sin categoría y no tiene. */
function NombreCategoria({ id, nombre }: { id?: number | null; nombre: string }) {
  if (!id) return <span style={corta}>{nombre}</span>
  return (
    <Link to={`/categorias/${id}`} style={corta} title={`Ver ${nombre}`}>
      {nombre}
    </Link>
  )
}

/** Gastar más sale en rojo y gastar menos en verde, sin céntimos. */
function Cambio({ valor }: { valor: number }) {
  const v = Math.round(valor)
  return (
    <span
      style={{
        padding: '4px 0',
        whiteSpace: 'nowrap',
        textAlign: 'right',
        color: v === 0 ? 'var(--tx3)' : v > 0 ? 'var(--down)' : 'var(--up)',
      }}
    >
      {v === 0 ? '=' : `${v > 0 ? '+' : '−'}${formatEur(Math.abs(v), false)}`}
    </span>
  )
}

export default function GastosCategoriaWidget() {
  // Offset en meses respecto al mes actual (0 = este mes), igual que en gastos fijos.
  const [offset, setOffset] = useState(0)

  const now = new Date()
  const sel = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const anio = sel.getFullYear()
  const mes = sel.getMonth() + 1
  // Agregado por categoría del mes, calculado en el backend (ya viene ordenado desc).
  const { data, isLoading, isError } = useGastosCategoria({ anio, mes })

  // Cambio frente al mes anterior. Un mes a medias se compara con los mismos días.
  const { data: movimientos } = useMovimientos()
  const anterior = sumarMeses({ anio, mes }, -1)
  const corte = diaDeCorte({ anio, mes }, now)
  const ahora = gastoPorCategoria(movimientos ?? [], { anio, mes }, corte)
  const antes = gastoPorCategoria(movimientos ?? [], anterior, corte)
  const cambio = (nombre: string) => (ahora.get(nombre) ?? 0) - (antes.get(nombre) ?? 0)
  // En el futuro no hay nada que comparar.
  const comparar = !!movimientos && offset <= 0 && antes.size > 0
  const suma = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0)
  const idDe = (nombre: string) =>
    movimientos?.find((m) => m.tipoMovimiento === 'GASTO' && m.categoriaNombre === nombre)?.categoriaId

  const navBtn: React.CSSProperties = {
    background: 'var(--bg3)',
    color: 'var(--tx1)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    width: 24,
    height: 24,
    lineHeight: '22px',
    cursor: 'pointer',
    fontSize: 14,
    padding: 0,
  }

  // La cabecera se pinta siempre: si no, no habría forma de salir de un mes vacío.
  const header = (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
        flexShrink: 0,
      }}
    >
      <button type="button" style={navBtn} onClick={() => setOffset((o) => o - 1)}
        aria-label="Mes anterior">‹</button>
      <span style={{ fontWeight: 600, fontSize: 13 }}>
        {MESES[mes - 1]} {anio}
        {offset === 0 && <span style={{ color: 'var(--tx2)', fontWeight: 400 }}> · actual</span>}
      </span>
      <button type="button" style={navBtn} onClick={() => setOffset((o) => o + 1)}
        aria-label="Mes siguiente">›</button>
    </div>
  )

  const total = sum((data ?? []).map((d) => Number(d.total || 0)))
  const items = (data ?? []).map((d, idx) => ({
    name: d.categoria ?? 'Otros',
    amount: Number(d.total || 0),
    pct: total ? Math.round((Number(d.total || 0) / total) * 100) : 0,
    // Color elegido en la categoría; las que aún no tienen uno caen en la paleta.
    color: d.color ?? PALETTE[idx % PALETTE.length],
  }))

  const cell: React.CSSProperties = { padding: '4px 0', whiteSpace: 'nowrap' }

  return (
    <div className={s.widget}>
      {header}

      {isLoading ? (
        <WidgetLoading />
      ) : isError ? (
        <WidgetError />
      ) : items.length === 0 ? (
        <WidgetEmpty message="Sin gastos este mes." />
      ) : (
        <div className={s.cuerpo}>
          <div className={s.rosco}>
            <DonutChart
              legend={false}
              labels={items.map((i) => i.name)}
              values={items.map((i) => i.amount)}
              colors={items.map((i) => i.color)}
              tooltipLabel={(c) => {
                const pct = total ? Math.round((Number(c.parsed) / total) * 100) : 0
                return ` ${c.label}: ${formatEur(Number(c.parsed))} · ${pct}%`
              }}
            />
          </div>
          <div className={`${s.lista} ${comparar ? s.conCambio : ''}`}>
            {items.map((i) => (
              <Fragment key={i.name}>
                <span
                  style={{ ...cell, display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}
                  title={i.name}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: i.color,
                      flexShrink: 0,
                    }}
                  />
                  <NombreCategoria id={idDe(i.name)} nombre={i.name} />
                </span>
                <span style={{ ...cell, fontWeight: 600, color: 'var(--tx1)', textAlign: 'right' }}>
                  {formatEur(i.amount)}
                </span>
                <span className={s.pct} style={{ ...cell, color: 'var(--tx2)', textAlign: 'right', width: 30 }}>
                  {i.pct}%
                </span>
                {comparar && <Cambio valor={cambio(i.name)} />}
              </Fragment>
            ))}
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', margin: '4px 0' }} />
            <span style={{ ...cell, fontWeight: 700, color: 'var(--tx1)' }}>Total</span>
            <span style={{ ...cell, fontWeight: 700, color: 'var(--tx1)', textAlign: 'right' }}>
              {formatEur(total)}
            </span>
            <span className={s.pct} />
            {comparar && <Cambio valor={suma(ahora) - suma(antes)} />}
            {comparar && (
              <small style={{ gridColumn: '1 / -1', color: 'var(--tx3)', fontSize: 11 }}>
                {corte
                  ? `Cambio frente al 1–${corte} de ${MESES[anterior.mes - 1].toLowerCase()}`
                  : `Cambio frente a ${MESES[anterior.mes - 1].toLowerCase()}`}
              </small>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
