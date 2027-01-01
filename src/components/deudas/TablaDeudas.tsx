import { useState } from 'react'
import { Menu, type OpcionMenu } from '@/components/inversiones/Desplegable'
import { ICONO } from '@/components/inversiones/iconos'
import { colorCifra } from '@/lib/cifras'
import { formatEur, formatPct } from '@/lib/format'
import { tipoDeudaLabel } from '@/lib/tiposDeuda'
import { detalleDeuda, fecha, sumar, textoCuota, type Deuda } from './comun'
import { Avance, DibujoDeuda, Nada } from './piezas'
import s from './Deudas.module.css'

type Columna = 'nombre' | 'avance' | 'cuota' | 'interes' | 'vence' | 'pendiente'
type Agrupar = 'no' | 'tipo' | 'acreedor'

const AGRUPAR: OpcionMenu<Agrupar>[] = [
  { value: 'no', label: 'Sin agrupar' },
  { value: 'tipo', label: 'Por tipo' },
  { value: 'acreedor', label: 'Por acreedor' },
]
const COLUMNAS: { clave: Columna; titulo: string; clase?: string }[] = [
  { clave: 'nombre', titulo: 'Deuda' },
  { clave: 'avance', titulo: 'Pagado' },
  { clave: 'cuota', titulo: 'Cuota', clase: s.num },
  { clave: 'interes', titulo: 'Interés', clase: `${s.num} ${s.colInteres}` },
  { clave: 'vence', titulo: 'Vence', clase: `${s.num} ${s.colVence}` },
  { clave: 'pendiente', titulo: 'Pendiente', clase: s.num },
]
/** null = no se sabe: va siempre al final. */
const VALOR: Record<Columna, (d: Deuda) => string | number | null> = {
  nombre: (d) => d.nombreDeuda,
  avance: (d) => d.avance,
  cuota: (d) => d.alMes || null,
  interes: (d) => d.interes ?? null,
  vence: (d) => d.fechaVencimiento,
  pendiente: (d) => d.pendiente,
}

interface Props {
  deudas: Deuda[]
  abierta?: number
  onAbrir: (id: number) => void
  onPagar: (d: Deuda) => void
  onNueva: () => void
}

export default function TablaDeudas({ deudas, abierta, onAbrir, onPagar, onNueva }: Props) {
  const [agrupar, setAgrupar] = useState<Agrupar>('no')
  const [orden, setOrden] = useState<{ por: Columna; sentido: 1 | -1 }>({ por: 'pendiente', sentido: -1 })
  // Los grupos salen abiertos, menos las saldadas.
  const [cambiados, setCambiados] = useState<string[]>([])

  const vivas = deudas.filter((d) => d.pendiente > 0)
  const saldadas = deudas.filter((d) => d.pendiente <= 0)

  function ordenar(l: Deuda[]) {
    const valor = VALOR[orden.por]
    return [...l].sort((a, b) => {
      const x = valor(a)
      const y = valor(b)
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      return orden.sentido * (typeof x === 'string' ? x.localeCompare(String(y), 'es') : x - Number(y))
    })
  }

  const fila = (d: Deuda) => (
    <div key={d.id} className={`${s.rejilla} ${s.fila}`} data-abierta={abierta === d.id || undefined}>
      <button type="button" className={s.abre} onClick={() => onAbrir(d.id)}>
        <DibujoDeuda deuda={d} />
        <span className={s.quien}><b>{d.nombreDeuda}</b><small>{detalleDeuda(d)}</small></span>
      </button>
      <Avance pct={d.avance} color={d.color} />
      <span className={`${s.num} ${s.colAncha}`}>
        {d.alMes > 0 ? <>{formatEur(Number(d.cuota))}<small>/{d.frecuencia === 'ANUAL' ? 'año' : 'mes'}</small></> : <Nada />}
      </span>
      <span className={`${s.num} ${s.colAncha} ${s.colInteres}`}>{d.interes == null ? <Nada /> : formatPct(Number(d.interes))}</span>
      <span className={`${s.num} ${s.colAncha} ${s.colVence}`}>{d.fechaVencimiento ? fecha(d.fechaVencimiento) : <Nada />}</span>
      <span className={`${s.num} ${s.pendiente}`} style={{ color: colorCifra('deuda', d.pendiente) }}>{formatEur(d.pendiente)}<small className={s.enMovil}>{textoCuota(d)}</small></span>
      {d.pendiente > 0
        ? <button type="button" className={`${s.suave} ${s.pagar}`} aria-label={`Pagar ${d.nombreDeuda}`} onClick={() => onPagar(d)}>Pagar</button>
        : <span className={s.colAncha} />}
    </div>
  )

  const grupo = (clave: string, titulo: string, l: Deuda[], total?: number) => {
    const abierto = cambiados.includes(clave) === (clave === 'saldadas')
    return (
      <div key={clave}>
        <button
          type="button"
          className={s.grupo}
          aria-expanded={abierto}
          onClick={() => setCambiados((c) => (c.includes(clave) ? c.filter((x) => x !== clave) : [...c, clave]))}
        >
          <i aria-hidden="true">›</i>{titulo} ({l.length}){total != null && <b style={{ color: colorCifra('deuda', total) }}>{formatEur(total)}</b>}
        </button>
        {abierto && ordenar(l).map(fila)}
      </div>
    )
  }

  const grupos = new Map<string, Deuda[]>()
  if (agrupar !== 'no')
    for (const d of vivas) {
      const titulo = agrupar === 'tipo' ? (tipoDeudaLabel(d.tipo) ?? 'Sin clasificar') : d.acreedor
      grupos.set(titulo, [...(grupos.get(titulo) ?? []), d])
    }
  const pendiente = (l: Deuda[]) => sumar(l, (d) => d.pendiente)
  const cuotas = sumar(vivas, (d) => d.alMes)

  return (
    <section className={`card ${s.tabla}`} aria-label="Mis deudas">
      <div className={s.barra}>
        <h2>Mis deudas</h2>
        <Menu opciones={AGRUPAR} valor={agrupar} onChange={setAgrupar} ariaLabel="Agrupar" icono={ICONO.agrupar} />
        <button type="button" className={s.boton} onClick={onNueva}>+ Añadir deuda</button>
      </div>
      <div className={`${s.rejilla} ${s.cabecera}`}>
        {COLUMNAS.map(({ clave, titulo, clase }) => {
          const activa = orden.por === clave
          return (
            <span key={clave} className={clase}>
              <button
                type="button"
                aria-label={`Ordenar por ${titulo.toLowerCase()}${activa ? (orden.sentido > 0 ? ', de menor a mayor' : ', de mayor a menor') : ''}`}
                onClick={() => setOrden({ por: clave, sentido: activa ? (orden.sentido === 1 ? -1 : 1) : clave === 'nombre' || clave === 'vence' ? 1 : -1 })}
              >
                {titulo}{activa && (orden.sentido > 0 ? ' ▲' : ' ▼')}
              </button>
            </span>
          )
        })}
        <span />
      </div>
      {agrupar === 'no'
        ? ordenar(vivas).map(fila)
        : [...grupos].sort((a, b) => pendiente(b[1]) - pendiente(a[1])).map(([t, l]) => grupo(`g-${t}`, t, l, pendiente(l)))}
      {vivas.length > 0 && (
        <div className={`${s.rejilla} ${s.total}`}>
          <span>Total</span>
          <Avance pct={(sumar(vivas, (d) => d.pagado) / sumar(vivas, (d) => d.total)) * 100} color="var(--tx3)" />
          <span className={`${s.num} ${s.colAncha}`}>{cuotas > 0 ? <>{formatEur(cuotas)}<small>/mes</small></> : <Nada />}</span>
          <span className={`${s.colAncha} ${s.colInteres}`} />
          <span className={`${s.colAncha} ${s.colVence}`} />
          <span className={`${s.num} ${s.pendiente}`} style={{ color: colorCifra('deuda', pendiente(vivas)) }}>{formatEur(pendiente(vivas))}</span>
          <span className={s.colAncha} />
        </div>
      )}
      {saldadas.length > 0 && grupo('saldadas', 'Saldadas', saldadas)}
    </section>
  )
}
