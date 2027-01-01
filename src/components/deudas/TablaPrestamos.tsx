import { useState } from 'react'
import { Menu, type OpcionMenu } from '@/components/inversiones/Desplegable'
import { ICONO } from '@/components/inversiones/iconos'
import { formatEur } from '@/lib/format'
import { fecha, sumar } from './comun'
import { Avance, Iniciales, Nada } from './piezas'
import type { Prestamo } from './prestamos'
import s from './Deudas.module.css'

type Columna = 'quien' | 'avance' | 'fecha' | 'prevista' | 'pendiente'
const AGRUPAR: OpcionMenu<'no' | 'quien'>[] = [
  { value: 'no', label: 'Sin agrupar' },
  { value: 'quien', label: 'Por persona' },
]
const COLUMNAS: { clave: Columna; titulo: string; clase?: string }[] = [
  { clave: 'quien', titulo: 'Quién' },
  { clave: 'avance', titulo: 'Devuelto' },
  { clave: 'fecha', titulo: 'Desde', clase: `${s.num} ${s.colVence}` },
  { clave: 'prevista', titulo: 'Previsto', clase: `${s.num} ${s.colVence}` },
  { clave: 'pendiente', titulo: 'Pendiente', clase: s.num },
]

interface Props {
  prestamos: Prestamo[]
  abierto?: number
  onAbrir: (id: number) => void
  onCobrar: (p: Prestamo) => void
  onNuevo: () => void
}

export default function TablaPrestamos({ prestamos, abierto, onAbrir, onCobrar, onNuevo }: Props) {
  const [agrupar, setAgrupar] = useState<'no' | 'quien'>('no')
  // Sin elegir columna: primero los que van tarde y, dentro, los que más deben.
  const [orden, setOrden] = useState<{ por: Columna; sentido: 1 | -1 } | null>(null)
  const [cambiados, setCambiados] = useState<string[]>([])

  const vivos = prestamos.filter((p) => p.pendiente > 0)
  const terminados = prestamos.filter((p) => p.pendiente <= 0)

  const ordenar = (l: Prestamo[]) =>
    [...l].sort((a, b) => {
      if (!orden) return Number(b.tarde) - Number(a.tarde) || b.pendiente - a.pendiente
      const x = a[orden.por]
      const y = b[orden.por]
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      return orden.sentido * (typeof x === 'string' ? x.localeCompare(String(y), 'es') : x - Number(y))
    })

  const fila = (p: Prestamo) => (
    <div key={p.id} className={`${s.rejilla} ${s.deben} ${s.fila}`} data-abierta={abierto === p.id || undefined}>
      <button type="button" className={s.abre} onClick={() => onAbrir(p.id)}>
        <Iniciales nombre={p.quien} color={p.color} />
        <span className={s.quien}><b>{p.quien}</b><small>{p.motivo}</small></span>
      </button>
      <Avance pct={p.avance} color={p.color} />
      <span className={`${s.num} ${s.colAncha} ${s.colVence}`}>{fecha(p.fecha)}</span>
      <span className={`${s.num} ${s.colAncha} ${s.colVence}`}>
        {p.perdidoEl ? 'Perdido' : !p.prevista ? <Nada /> : p.tarde ? <span className={s.tarde}>{fecha(p.prevista)}</span> : fecha(p.prevista)}
      </span>
      <span className={`${s.num} ${s.pendiente}`}>
        {formatEur(p.pendiente)}
        <small className={s.enMovil}>
          {p.perdidoEl ? 'perdido' : p.pendiente <= 0 ? 'devuelto' : p.tarde ? <span className={s.tarde}>fecha pasada</span> : p.prevista ? `hasta el ${fecha(p.prevista)}` : 'sin fecha'}
        </small>
      </span>
      {p.pendiente > 0
        ? <button type="button" className={`${s.suave} ${s.pagar}`} aria-label={`${p.quien} me ha pagado`} onClick={() => onCobrar(p)}>Me ha pagado</button>
        : <span className={s.colAncha} />}
    </div>
  )

  const grupo = (clave: string, titulo: string, l: Prestamo[], total?: string) => {
    const estaAbierto = cambiados.includes(clave) === (clave === 'terminados')
    return (
      <div key={clave}>
        <button
          type="button"
          className={s.grupo}
          aria-expanded={estaAbierto}
          onClick={() => setCambiados((c) => (c.includes(clave) ? c.filter((x) => x !== clave) : [...c, clave]))}
        >
          <i aria-hidden="true">›</i>{titulo} ({l.length}){total && <b>{total}</b>}
        </button>
        {estaAbierto && ordenar(l).map(fila)}
      </div>
    )
  }

  const pendiente = (l: Prestamo[]) => sumar(l, (p) => p.pendiente)
  const grupos = new Map<string, Prestamo[]>()
  if (agrupar === 'quien') for (const p of vivos) grupos.set(p.quien, [...(grupos.get(p.quien) ?? []), p])

  return (
    <section className={`card ${s.tabla}`} aria-label="Me deben">
      <div className={s.barra}>
        <h2>Me deben</h2>
        <Menu opciones={AGRUPAR} valor={agrupar} onChange={setAgrupar} ariaLabel="Agrupar" icono={ICONO.agrupar} />
        <button type="button" className={s.boton} onClick={onNuevo}>+ Me deben dinero</button>
      </div>
      <div className={`${s.rejilla} ${s.deben} ${s.cabecera}`}>
        {COLUMNAS.map(({ clave, titulo, clase }) => {
          const activa = orden?.por === clave
          return (
            <span key={clave} className={clase}>
              <button
                type="button"
                aria-label={`Ordenar por ${titulo.toLowerCase()}${activa ? (orden.sentido > 0 ? ', de menor a mayor' : ', de mayor a menor') : ''}`}
                onClick={() => setOrden({ por: clave, sentido: activa ? (orden.sentido === 1 ? -1 : 1) : clave === 'quien' || clave === 'prevista' ? 1 : -1 })}
              >
                {titulo}{activa && (orden.sentido > 0 ? ' ▲' : ' ▼')}
              </button>
            </span>
          )
        })}
        <span />
      </div>
      {agrupar === 'no'
        ? ordenar(vivos).map(fila)
        : [...grupos].sort((a, b) => pendiente(b[1]) - pendiente(a[1])).map(([t, l]) => grupo(`g-${t}`, t, l, formatEur(pendiente(l))))}
      {terminados.length > 0 && grupo('terminados', 'Terminados', terminados)}
    </section>
  )
}
