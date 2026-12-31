import { useActualizarRecurrente } from '@/hooks/useFinance'
import EmptyState from '@/components/ui/EmptyState'
import Toggle from '@/components/ui/Toggle'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { notifyOk, notifyError } from '@/lib/notify'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import {
  MESES_LARGOS,
  cobroEnMes,
  cobrosDelMes,
  fechaCorta,
  evolucion,
  pagados,
  sumaCobros,
} from '@/lib/recurrentes'
import type { GastoRecurrenteResponse, TipoPago } from '@/types/api'
import type { AbrirVentana } from './comun'
import { EstadoPago } from './PagosMes'
import s from './Recurrentes.module.css'

/** Línea mínima con la evolución del precio. */
function Tendencia({ rec }: { rec: GastoRecurrenteResponse }) {
  const v = evolucion(rec).map((h) => h.importe)
  if (v.length < 2) return <span className={s.sinCambios}>Sin cambios</span>
  const min = Math.min(...v)
  const rango = Math.max(...v) - min || 1
  const y = (x: number) => 21 - ((x - min) / rango) * 16
  const variable = rec.tipoImporte === 'VARIABLE'
  const ancho = 92 / (variable ? v.length - 1 : v.length)
  const trazo = v.map((x, i) => (variable ? `L${2 + i * ancho} ${y(x)}` : `V${y(x)}H${2 + (i + 1) * ancho}`))
  return (
    <svg
      className={s.tendencia}
      viewBox="0 0 96 26"
      role="img"
      aria-label={`De ${formatEur(v[0])} a ${formatEur(v[v.length - 1])}`}
    >
      <path d={`M2 ${y(v[0])}${trazo.join('')}`} />
    </svg>
  )
}

type Props = { recs: GastoRecurrenteResponse[]; tipoPago: TipoPago; abrir: AbrirVentana }

/** Pestañas «Recurrentes» y «Suscripciones»: una fila por pago. */
export default function ListaPagos({ recs, tipoPago, abrir }: Props) {
  const actualizar = useActualizarRecurrente()
  const lista = recs.filter((r) => r.tipoPago === tipoPago)
  const esSuscripcion = tipoPago === 'SUSCRIPCION'

  if (lista.length === 0) {
    return (
      <div className="card">
        <EmptyState
          message={
            esSuscripcion
              ? 'No tienes suscripciones registradas. Añade la primera para controlar cuánto te cuestan.'
              : 'No tienes gastos recurrentes registrados. Añade el primero para ver en qué mes pagas cada uno.'
          }
          actionLabel={esSuscripcion ? 'Añadir tu primera suscripción' : 'Añadir tu primer recurrente'}
          onAction={() => abrir({ tipo: 'alta', tipoPago })}
        />
      </div>
    )
  }

  const hoy = new Date()
  const anio = hoy.getFullYear()
  const mesActual = hoy.getMonth()
  const activos = lista.filter((r) => r.active)
  const esteMes = cobrosDelMes(lista, anio, mesActual)
  const porApuntar = esteMes.filter((c) => c.importe === null).length
  const totalAnio = MESES_LARGOS.reduce((a, _, m) => a + sumaCobros(cobrosDelMes(lista, anio, m)), 0)
  const proximoAnual = activos
    .filter((r) => r.frecuencia === 'ANUAL' && r.fechaProximoPago)
    .sort((a, b) => a.fechaProximoPago!.localeCompare(b.fechaProximoPago!))[0]

  // Los mensuales por día del mes; los anuales por mes y día.
  const alta = (r: GastoRecurrenteResponse) => r.fechaPrimerPago ?? '0000-00-00'
  const mensuales = activos
    .filter((r) => r.frecuencia === 'MENSUAL')
    .sort((a, b) => alta(a).slice(8).localeCompare(alta(b).slice(8)))
  const anuales = activos
    .filter((r) => r.frecuencia === 'ANUAL')
    .sort((a, b) => alta(a).slice(5).localeCompare(alta(b).slice(5)))
  const bajas = lista.filter((r) => !r.active)

  /** El back sella la fecha de baja al desactivar y abre otro periodo al reactivar. */
  async function cambiarActivo(rec: GastoRecurrenteResponse, active: boolean) {
    try {
      await actualizar.mutateAsync({
        id: rec.id,
        nombre: rec.nombre,
        categoriaId: rec.categoriaId!,
        tipoPago: rec.tipoPago,
        frecuencia: rec.frecuencia,
        fechaPrimerPago: rec.fechaPrimerPago ?? hoyISO(),
        active,
        tipoImporte: rec.tipoImporte,
      })
      notifyOk(`${rec.nombre}: ${active ? 'de alta otra vez' : 'dado de baja'}`)
    } catch (error) {
      notifyError(error)
    }
  }

  function fila(r: GastoRecurrenteResponse) {
    const dia = Number(alta(r).slice(8))
    const cobro = r.active ? cobroEnMes(r, anio, mesActual) : null
    return (
      <li key={r.id} className={`${s.fila} ${r.active ? '' : s.inactiva}`}>
        <button type="button" className={s.filaNombre} onClick={() => abrir({ tipo: 'detalle', id: r.id })}>
          <span>{r.nombre}</span>
          <small>
            {r.categoriaNombre ?? 'Sin categoría'}
            {r.tipoImporte === 'VARIABLE' && ' · variable'}
          </small>
        </button>
        <span className={s.filaCuando}>
          {r.fechaPrimerPago
            ? r.frecuencia === 'ANUAL'
              ? `${dia} de ${MESES_LARGOS[Number(r.fechaPrimerPago.slice(5, 7)) - 1]}`
              : `Día ${dia}`
            : '—'}
        </span>
        <span className={s.filaProximo}>
          {r.active
            ? r.fechaProximoPago
              ? fechaCorta(r.fechaProximoPago)
              : '—'
            : `Baja: ${r.fechaFin ? fechaCorta(r.fechaFin) : '—'}`}
        </span>
        <span className={s.filaTendencia}>
          <Tendencia rec={r} />
        </span>
        <span className={s.filaImporte}>
          {formatEur(r.importeActual, true)}
          {cobro && cobro.importe === null && <small className={s.pendiente}>Falta este mes</small>}
        </span>
        <span className={s.filaEstado}>
          {cobro ? (
            <EstadoPago cobro={cobro} onClick={() => abrir({ tipo: 'pago', id: r.id, anio, mes: mesActual })} />
          ) : (
            r.active && <small>No toca</small>
          )}
        </span>
        <span className={s.filaActivo}>
          <Toggle
            checked={r.active}
            ariaLabel={`${r.nombre}: ${r.active ? 'activo' : 'dado de baja'}`}
            disabled={actualizar.isPending}
            onChange={(v) => cambiarActivo(r, v)}
          />
        </span>
      </li>
    )
  }

  function grupo(titulo: string, detalle: string, filas: GastoRecurrenteResponse[]) {
    if (filas.length === 0) return null
    return (
      <section className={s.grupo} aria-label={titulo}>
        <div className={s.grupoTitulo}>
          <h2>{titulo}</h2>
          <span>{detalle}</span>
        </div>
        <div className={`${s.fila} ${s.cabecera}`} aria-hidden="true">
          <span>Nombre</span>
          <span>Cuándo</span>
          <span>Próximo pago</span>
          <span className={s.filaTendencia}>Precio</span>
          <span className={s.filaImporte}>Importe</span>
          <span className={s.filaEstado}>Este mes</span>
          <span className={s.filaActivo}>Activo</span>
        </div>
        <ul>{filas.map(fila)}</ul>
      </section>
    )
  }

  return (
    <>
      <StatGrid>
        <StatCard
          label="Este mes"
          value={formatEur(sumaCobros(esteMes), true)}
          hint={
            <>
              {esteMes.length > 0 &&
                `Pagado ${formatEur(sumaCobros(pagados(esteMes)), true)}, ${pagados(esteMes).length} de ${esteMes.length}`}
              {porApuntar > 0 && `. Sin contar ${porApuntar} por apuntar`}
            </>
          }
        />
        <StatCard label={`Todo ${anio}`} value={formatEur(totalAnio, true)} />
        <StatCard
          label="Próximo pago anual"
          value={proximoAnual ? formatEur(proximoAnual.importeActual, true) : '—'}
          hint={proximoAnual && `${proximoAnual.nombre}, ${fechaCorta(proximoAnual.fechaProximoPago!)}`}
        />
        <StatCard label="Activos" value={activos.length} hint={bajas.length > 0 && `${bajas.length} de baja`} />
      </StatGrid>
      <div className={`pantalla-scroll ${s.zona}`}>
      {grupo('Mensuales', `${mensuales.length}, por día de cobro`, mensuales)}
      {grupo('Anuales', `${anuales.length}, por mes de cobro`, anuales)}
      {grupo('Dados de baja', 'Conservan su historial', bajas)}
      </div>
    </>
  )
}
