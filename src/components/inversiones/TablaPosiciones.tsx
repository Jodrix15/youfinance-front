import { useState } from 'react'
import { formatCantidad, formatEur, formatPct, formatPrecio } from '@/lib/format'
import type { RangoPatrimonio, VariacionesInversion } from '@/types/api'
import { Menu } from './Desplegable'
import Variacion from './Variacion'
import { agrupar, detallePosicion, PERIODOS, type Agrupacion, type Cuenta, type Fila, type Grupo } from './cartera'
import { ICONO } from './iconos'
import s from './Cartera.module.css'

type Columna = 'nombre' | 'precio' | 'cantidad' | 'valor' | 'peso' | 'variacion'

const AGRUPAR: { value: Agrupacion; label: string }[] = [
  { value: 'cuenta', label: 'Por cuenta' },
  { value: 'categoria', label: 'Por categoría' },
  { value: 'no', label: 'Sin agrupar' },
]

export default function TablaPosiciones({
  filas,
  cuentas,
  total,
  variaciones,
  periodo,
  onPeriodo,
  faltan,
  abierta,
  onPosicion,
  onCuenta,
  onCompletar,
}: {
  filas: Fila[]
  cuentas: Cuenta[]
  total: number
  variaciones?: VariacionesInversion
  periodo: RangoPatrimonio
  onPeriodo: (p: RangoPatrimonio) => void
  /** Cuántas posiciones no tienen cantidad. */
  faltan: number
  /** Posición abierta en el panel. */
  abierta?: number
  onPosicion: (id: number) => void
  onCuenta: (id: number) => void
  onCompletar: () => void
}) {
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('cuenta')
  const [plegados, setPlegados] = useState<string[]>([])
  const [orden, setOrden] = useState<{ por: Columna; dir: 1 | -1 } | null>(null)

  // El total solo sale de las posiciones con precios: se dice de cuántas.
  const posiciones = filas.filter((f) => f.posicion).length
  const conPrecio = variaciones?.posiciones.length ?? 0
  const variacionDe = (f: Fila) => variaciones?.posiciones.find((v) => v.inversionId === f.posicion?.id)
  // Si el precio no se sabía al empezar el periodo, se dice desde cuándo se cuenta.
  const tardia = (desde: string) => (variaciones && desde > variaciones.inicio ? desde : undefined)

  const clave: Record<Columna, (f: Fila) => string | number> = {
    nombre: (f) => f.nombre,
    precio: (f) => f.posicion?.precio ?? -1,
    cantidad: (f) => f.posicion?.cantidad ?? -1,
    valor: (f) => f.valor,
    peso: (f) => f.valor,
    variacion: (f) => variacionDe(f)?.porcentaje ?? -Infinity,
  }
  function ordenar(l: Fila[]) {
    if (!orden) return l
    return [...l].sort((a, b) => {
      const [x, y] = [clave[orden.por](a), clave[orden.por](b)]
      if (x === y) return 0
      return (typeof x === 'string' ? x.localeCompare(String(y), 'es') : x < Number(y) ? -1 : 1) * orden.dir
    })
  }
  const cabecera = (por: Columna, texto: string, clase = '') => (
    <span className={clase}>
      <button
        type="button"
        onClick={() => setOrden((o) => (o?.por === por ? { por, dir: o.dir === 1 ? -1 : 1 } : { por, dir: por === 'nombre' ? 1 : -1 }))}
      >
        {texto}{orden?.por === por && (orden.dir === 1 ? ' ▲' : ' ▼')}
      </button>
    </span>
  )

  const grupos: Grupo[] = agrupar(filas, agrupacion)
  // Una cuenta recién creada también tiene que verse, para poder abrirla.
  if (agrupacion === 'cuenta')
    cuentas.filter((c) => !grupos.some((g) => g.clave === `c-${c.id}`)).forEach((c) =>
      grupos.push({ clave: `c-${c.id}`, nombre: c.nombre, color: c.color, filas: [], valor: 0, aportado: 0 }))

  function fila(f: Fila) {
    const p = f.posicion
    const v = variacionDe(f)
    const datos = (
      <>
        <span className={s.activo}>
          <i className={s.punto} style={{ background: f.color }} />
          <span>
            <b>{f.nombre}</b>
            {p && <small className={s.enAncho}>{detallePosicion(p)}</small>}
            {p && (
              <small className={s.enMovil}>
                {p.cantidad != null ? `${formatCantidad(p.cantidad)} × ${formatPrecio(p.precio)}` : detallePosicion(p)}
              </small>
            )}
          </span>
        </span>
        <span className={`${s.num} ${s.colPrecio}`}>{p?.precio != null ? formatPrecio(p.precio) : <span className={s.nada}>—</span>}</span>
        <span className={`${s.num} ${s.colCantidad}`}>{p?.cantidad != null ? formatCantidad(p.cantidad) : <span className={s.nada}>—</span>}</span>
        <b className={s.num}>{formatEur(f.valor)}</b>
        <span className={`${s.num} ${s.colPeso}`}>{total > 0 ? formatPct((f.valor / total) * 100) : '—'}</span>
        <span className={s.num}><Variacion valor={v?.porcentaje} desde={v && tardia(v.desde)} /></span>
      </>
    )
    if (!p) return <div key={`e-${f.cuenta.id}`} className={`${s.rejilla} ${s.fila}`}>{datos}<span className={s.colFlecha} /></div>
    return (
      <button
        key={p.id}
        type="button"
        className={`${s.rejilla} ${s.fila}`}
        aria-pressed={abierta === p.id}
        onClick={() => onPosicion(p.id)}
      >
        {datos}
        <span className={`${s.colFlecha} ${s.nada}`} aria-hidden="true">›</span>
      </button>
    )
  }

  return (
    <section className={`card ${s.posiciones}`} aria-label="Posiciones">
      <div className={s.barra}>
        <h2>Posiciones</h2>
        <Menu
          opciones={AGRUPAR}
          valor={agrupacion}
          onChange={(v) => {
            setAgrupacion(v)
            setPlegados([])
          }}
          ariaLabel="Agrupar posiciones"
          icono={ICONO.agrupar}
        />
        <Menu opciones={PERIODOS} valor={periodo} onChange={onPeriodo} ariaLabel="Periodo de la variación" icono={ICONO.calendario} />
      </div>
      {faltan > 0 && (
        <div className={s.aviso}>
          <span>
            Falta la cantidad de {faltan} {faltan === 1 ? 'posición' : 'posiciones'}. Hasta entonces, su valor lo escribes tú.
          </span>
          <button type="button" className={s.boton} onClick={onCompletar}>Completar</button>
        </div>
      )}
      <div className={`${s.rejilla} ${s.cabecera}`}>
        {cabecera('nombre', 'Activo')}
        {cabecera('precio', 'Precio', `${s.num} ${s.colPrecio}`)}
        {cabecera('cantidad', 'Cantidad', `${s.num} ${s.colCantidad}`)}
        {cabecera('valor', 'Valor', s.num)}
        {cabecera('peso', 'Peso', `${s.num} ${s.colPeso}`)}
        {cabecera('variacion', PERIODOS.find((p) => p.value === periodo)!.largo, s.num)}
        <span />
      </div>
      {agrupacion === 'no' ? ordenar(filas).map(fila) : grupos.map((g) => {
        const abierto = !plegados.includes(g.clave)
        const plegar = () => setPlegados((l) => (abierto ? [...l, g.clave] : l.filter((x) => x !== g.clave)))
        const cuenta = agrupacion === 'cuenta' && g.clave !== 'c-0' ? Number(g.clave.slice(2)) : null
        return (
          <div key={g.clave}>
            <div className={s.grupo}>
              <button type="button" aria-expanded={abierto} aria-label={`${abierto ? 'Plegar' : 'Desplegar'} ${g.nombre}`} onClick={plegar}>
                <span className={s.pliegue} aria-hidden="true">›</span>
              </button>
              {cuenta != null
                ? <button type="button" className={s.aCuenta} onClick={() => onCuenta(cuenta)}>{g.nombre} ›</button>
                : <button type="button" onClick={plegar}>{g.nombre}</button>}
            </div>
            {abierto && ordenar(g.filas).map(fila)}
            {abierto && g.filas.length === 0 && <p className={s.vacia}>Todavía no hay nada en esta cuenta.</p>}
          </div>
        )
      })}
      <div className={`${s.rejilla} ${s.total}`}>
        <span className={s.activo}>Total</span>
        <span className={s.colPrecio} />
        <span className={s.colCantidad} />
        <span className={s.num}>{formatEur(total)}</span>
        <span className={`${s.num} ${s.colPeso}`}>{total > 0 ? formatPct(100) : '—'}</span>
        <span className={s.num}><Variacion valor={variaciones?.total} nota={conPrecio < posiciones ? `de ${conPrecio} de ${posiciones}` : undefined} /></span>
        <span className={s.colFlecha} />
      </div>
    </section>
  )
}
