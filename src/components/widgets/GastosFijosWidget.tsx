import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGastosFijosMes, useDeudas, useRecurrentes } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { mesDe, sumarMeses } from '@/lib/gastos'
import { MESES_CORTOS, MESES_LARGOS, cobrosDelMes, esAnual, mayuscula, sumaCobros } from '@/lib/recurrentes'
import { Cifra, Icono, Pasos, Pie } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

export default function GastosFijosWidget() {
  // Meses desde el actual (0 = este).
  const [n, setN] = useState(0)
  const mes = sumarMeses(mesDe(new Date()), n)
  // Importes del mes calculados en el backend; los nombres salen de las listas.
  const { data, isLoading, isError } = useGastosFijosMes(mes.anio, mes.mes)
  const { data: recs } = useRecurrentes()
  const { data: deudas } = useDeudas()

  const cobros = cobrosDelMes(recs ?? [], mes.anio, mes.mes - 1)
  const nombres = (tipo: 'RECURRENTE' | 'SUSCRIPCION') =>
    cobros.filter((c) => c.rec.tipoPago === tipo).map((c) => c.rec.nombre).join(', ')
  const anuales = cobros.filter(esAnual)
  // Una cuota anual se paga en el mes en que empezó la deuda (o en el que vence).
  const conCuota = (deudas ?? []).filter((d) =>
    Number(d.cuota) > 0 && Number(d.cantidadPendiente) > 0 &&
    (d.frecuencia !== 'ANUAL' || Number((d.fechaInicio ?? d.fechaVencimiento)?.slice(5, 7)) === mes.mes))
  const total = Number(data?.total ?? 0)
  const filas = [
    { nombre: 'Recurrentes', detalle: nombres('RECURRENTE'), valor: Number(data?.recurrentes ?? 0), icono: 'house', color: '#2f81f7', a: '/recurrentes' },
    {
      nombre: 'Cuotas de deuda',
      detalle: conCuota.map((d) => d.nombreDeuda).join(', '),
      valor: Number(data?.cuotasDeuda ?? 0), icono: 'bank', color: '#d85a30', a: '/deudas',
    },
    { nombre: 'Suscripciones', detalle: nombres('SUSCRIPCION'), valor: Number(data?.suscripciones ?? 0), icono: 'film', color: '#8b7ec8', a: '/recurrentes/suscripciones' },
  ]

  return (
    <WidgetFrame controles={
      <Pasos que="Mes" texto={`${mayuscula(MESES_CORTOS[mes.mes - 1])} ${mes.anio}`} onPaso={(x) => setN(n + x)} />
    }>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : (
        <>
          <Cifra valor={total}>en {MESES_LARGOS[mes.mes - 1]}{n === 0 && ', el mes actual'}</Cifra>
          <ul className={`${s.lista} ${s.repartida}`}>
            {filas.map((f) => (
              <li key={f.nombre} className={s.fila}>
                <Link to={f.a}>
                  <Icono icono={f.icono} color={f.color} />
                  <span className={s.texto}>
                    <span>{f.nombre}</span>
                    {f.valor > 0 && f.detalle && <small title={f.detalle}>{f.detalle}</small>}
                  </span>
                  <span className={s.valor}>
                    <b>{formatEur(f.valor)}</b>
                    <small>{total > 0 ? `${Math.round((f.valor / total) * 100)} %` : '—'}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pie enlace={{ a: '/recurrentes', texto: 'Ver recurrentes' }}>
            {sumaCobros(anuales) > 0 &&
              `Este mes hay ${anuales.length === 1 ? 'un pago anual' : 'pagos anuales'} de ${formatEur(sumaCobros(anuales))}`}
          </Pie>
        </>
      )}
    </WidgetFrame>
  )
}
