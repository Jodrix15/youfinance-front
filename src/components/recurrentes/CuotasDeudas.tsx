import { Link, useNavigate } from 'react-router-dom'
import { detalleDeuda, preparar, sumar, textoAvance, type Deuda } from '@/components/deudas/comun'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { useDeudas } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { cuotaEnMes, cuotasHastaFinDeAnio, mesCuotaAnual, proximaCuotaAnual } from '@/lib/cuotas'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { MESES_LARGOS, fechaCorta, mesLargo } from '@/lib/recurrentes'
import s from './Recurrentes.module.css'

/** Cuándo toca la cuota, o por qué no toca ahora. */
function cuando(d: Deuda, hoy: string): string {
  if (d.fechaVencimiento && d.fechaVencimiento < hoy) return 'Plazo vencido'
  if (d.fechaInicio && d.fechaInicio > hoy) return `Desde ${fechaCorta(d.fechaInicio)}`
  if (d.frecuencia === 'MENSUAL') return 'Cada mes'
  const mes = mesCuotaAnual(d)
  return mes === null ? 'Sin fecha' : `En ${MESES_LARGOS[mes]}`
}

/** Pestaña «Deudas»: lo que se va en cuotas. Solo para consultar; se gestionan en Deudas. */
export default function CuotasDeudas() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useDeudas()

  if (isLoading) return <Skeleton width="100%" height={320} radius="var(--r-lg)" />
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const vivas = preparar(data ?? []).filter((d) => d.pendiente > 0)
  const conCuota = vivas.filter((d) => d.alMes > 0)
  const sinCuota = vivas.filter((d) => d.alMes <= 0)

  if (conCuota.length === 0) {
    return (
      <div className="card">
        <EmptyState
          message={
            vivas.length > 0
              ? 'Ninguna de tus deudas tiene cuota. Ponla en Deudas y saldrá aquí.'
              : 'No tienes deudas por pagar. Cuando haya alguna con cuota, saldrá aquí.'
          }
          actionLabel="Ir a Deudas"
          onAction={() => navigate('/deudas')}
        />
      </div>
    )
  }

  const hoy = hoyISO()
  const anio = Number(hoy.slice(0, 4))
  const mes = Number(hoy.slice(5, 7)) - 1
  const tocan = conCuota.filter((d) => cuotaEnMes(d, anio, mes) > 0)
  const proxima = proximaCuotaAnual(conCuota, anio, mes)

  const fila = (d: Deuda) => (
    <li key={d.id} className={`${s.fila} ${s.filaDeuda}`}>
      <Link className={s.filaNombre} to={`/deudas?deuda=${d.id}`}>
        <span>{d.nombreDeuda}</span>
        <small>{detalleDeuda(d)}</small>
      </Link>
      <span className={s.deudaCuando}>{cuando(d, hoy)}</span>
      <span className={s.deudaFin}>{d.fechaVencimiento ? fechaCorta(d.fechaVencimiento) : '—'}</span>
      <span className={s.deudaPendiente} style={{ color: colorCifra('deuda', d.pendiente) }}>
        {formatEur(d.pendiente, true)}
        <small>{textoAvance(d.avance)} pagado</small>
      </span>
      <span className={s.filaImporte}>{formatEur(Number(d.cuota), true)}</span>
    </li>
  )

  const grupo = (titulo: string, lista: Deuda[], detalle: string) =>
    lista.length > 0 && (
      <section className={s.grupo} aria-label={titulo}>
        <div className={s.grupoTitulo}>
          <h2>{titulo}</h2>
          <span>{detalle}</span>
        </div>
        <div className={`${s.fila} ${s.filaDeuda} ${s.cabecera}`} aria-hidden="true">
          <span>Deuda</span>
          <span>Cuándo</span>
          <span>Termina</span>
          <span className={s.deudaPendiente}>Pendiente</span>
          <span className={s.filaImporte}>Cuota</span>
        </div>
        <ul>{[...lista].sort((a, b) => Number(b.cuota) - Number(a.cuota)).map(fila)}</ul>
      </section>
    )

  const mensuales = conCuota.filter((d) => d.frecuencia !== 'ANUAL')
  const anuales = conCuota.filter((d) => d.frecuencia === 'ANUAL')
  const cuotas = (l: Deuda[], cada: string) =>
    `${l.length} ${l.length === 1 ? 'cuota' : 'cuotas'}, ${formatEur(sumar(l, (d) => Number(d.cuota)), true)} ${cada}`

  return (
    <>
      <StatGrid>
        <StatCard
          label="Este mes"
          value={formatEur(sumar(tocan, (d) => cuotaEnMes(d, anio, mes)), true)}
          hint={`${tocan.length} ${tocan.length === 1 ? 'cuota' : 'cuotas'}`}
        />
        <StatCard
          label={`Hasta final de ${anio}`}
          value={formatEur(sumar(conCuota, (d) => cuotasHastaFinDeAnio(d, anio, mes)), true)}
          hint="Con las cuotas de este mes"
        />
        <StatCard
          label="Próxima cuota anual"
          value={proxima ? formatEur(proxima.importe, true) : '—'}
          hint={proxima && `${proxima.deuda.nombreDeuda}, ${mesLargo(proxima.mes)}`}
        />
        <StatCard
          label="Pendiente"
          value={formatEur(sumar(conCuota, (d) => d.pendiente), true)}
          color={colorCifra('deuda', sumar(conCuota, (d) => d.pendiente))}
          hint={`${conCuota.length} ${conCuota.length === 1 ? 'deuda' : 'deudas'} con cuota`}
        />
      </StatGrid>
      <div className={`pantalla-scroll ${s.zona}`}>
        {grupo('Mensuales', mensuales, cuotas(mensuales, 'al mes'))}
        {grupo('Anuales', anuales, cuotas(anuales, 'al año'))}
        {sinCuota.length > 0 && (
          <p className={s.leyenda}>Sin cuota y fuera de este resumen: {sinCuota.map((d) => d.nombreDeuda).join(', ')}.</p>
        )}
      </div>
    </>
  )
}
