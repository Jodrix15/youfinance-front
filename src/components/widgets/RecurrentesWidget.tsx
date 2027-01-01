import { Link } from 'react-router-dom'
import { useCategorias, useRecurrentes } from '@/hooks/useFinance'
import { dentroDe, diasHasta } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { MESES_CORTOS } from '@/lib/recurrentes'
import { Cifra, Icono, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

/** Los próximos pagos, el más cercano primero. */
export default function RecurrentesWidget() {
  const { data, isLoading, isError } = useRecurrentes()
  const { data: categorias } = useCategorias()
  const activos = (data ?? [])
    .filter((r) => r.active)
    .sort((a, b) => (a.fechaProximoPago ?? '9').localeCompare(b.fechaProximoPago ?? '9') || a.nombre.localeCompare(b.nombre))
  const pronto = activos.filter((r) => r.fechaProximoPago && diasHasta(r.fechaProximoPago) <= 30)
  // Los anuales cuentan como su doceava parte.
  const media = activos.reduce((a, r) => a + Number(r.importeActual ?? 0) / (r.frecuencia === 'ANUAL' ? 12 : 1), 0)

  return (
    <WidgetFrame>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : activos.length === 0 ? (
        <WidgetEmpty message="Sin gastos recurrentes activos." enlace={{ a: '/recurrentes', texto: 'Añadir uno' }} />
      ) : (
        <>
          <Cifra valor={pronto.reduce((a, r) => a + Number(r.importeActual ?? 0), 0)}>en los próximos 30 días</Cifra>
          <Lista
            de={activos}
            alto={48}
            clave={(r) => r.id}
            enlace={{ a: '/recurrentes', texto: 'Ver recurrentes' }}
            pie={<span title="Los gastos anuales cuentan como su doceava parte">Media al mes: <b>{formatEur(media)}</b></span>}
            fila={(r) => {
              const f = r.fechaProximoPago
              const cat = categorias?.find((c) => c.id === r.categoriaId)
              return (
                <Link to={`/recurrentes${r.tipoPago === 'SUSCRIPCION' ? '/suscripciones' : ''}?pago=${r.id}`}>
                  <span className={s.dia} data-ya={(f && diasHasta(f) <= 3) || undefined}>
                    <b>{f ? Number(f.slice(8)) : '—'}</b>{f && MESES_CORTOS[Number(f.slice(5, 7)) - 1]}
                  </span>
                  <Icono icono={cat?.icono} color={cat?.color} si="arrow-repeat" />
                  <span className={s.texto}>
                    <span>{r.nombre}</span>
                    <small>{r.frecuencia === 'ANUAL' ? 'Anual' : 'Mensual'}{f && ` · ${dentroDe(f)}`}</small>
                  </span>
                  <span className={s.valor}><b>{formatEur(r.importeActual)}</b></span>
                </Link>
              )
            }}
          />
        </>
      )}
    </WidgetFrame>
  )
}
