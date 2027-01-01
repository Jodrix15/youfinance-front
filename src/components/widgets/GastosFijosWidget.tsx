import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGastosFijosMes, useRecurrentes } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { mesDe, sumarMeses } from '@/lib/gastos'
import { MESES_CORTOS, cobrosDelMes, esAnual, mayuscula, sumaCobros } from '@/lib/recurrentes'
import { Cifra, Icono, Pasos, Pie } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

export default function GastosFijosWidget() {
  // Meses desde el actual (0 = este).
  const [n, setN] = useState(0)
  const mes = sumarMeses(mesDe(new Date()), n)
  // Importes del mes calculados en el backend.
  const { data, isLoading, isError } = useGastosFijosMes(mes.anio, mes.mes)
  const { data: recs } = useRecurrentes()

  const anuales = cobrosDelMes(recs ?? [], mes.anio, mes.mes - 1).filter(esAnual)
  const meses = `${Math.abs(n)} ${Math.abs(n) === 1 ? 'mes' : 'meses'}`
  const total = Number(data?.total ?? 0)
  const filas = [
    { nombre: 'Recurrentes', valor: Number(data?.recurrentes ?? 0), icono: 'house', color: '#2f81f7', a: '/recurrentes' },
    { nombre: 'Cuotas de deuda', valor: Number(data?.cuotasDeuda ?? 0), icono: 'bank', color: '#d85a30', a: '/deudas' },
    { nombre: 'Suscripciones', valor: Number(data?.suscripciones ?? 0), icono: 'film', color: '#8b7ec8', a: '/recurrentes/suscripciones' },
  ]

  return (
    <WidgetFrame controles={
      <Pasos que="Mes" texto={`${mayuscula(MESES_CORTOS[mes.mes - 1])} ${mes.anio}`} onPaso={(x) => setN(n + x)} />
    }>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : (
        <>
          <Cifra valor={total}>{n === 0 ? 'mes actual' : n < 0 ? `hace ${meses}` : `en ${meses}`}</Cifra>
          <ul className={`${s.lista} ${s.repartida}`}>
            {filas.map((f) => (
              <li key={f.nombre} className={s.fila}>
                <Link to={f.a}>
                  <Icono icono={f.icono} color={f.color} />
                  <span className={s.texto}><span>{f.nombre}</span></span>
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
