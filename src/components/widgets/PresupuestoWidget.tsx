import { Link } from 'react-router-dom'
import { useCategorias, useMovimientos, usePresupuestos } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import { diasEnMes, gastoReal, semanaDeDia, tramoSemana } from '@/lib/presupuestos'
import { MESES_LARGOS } from '@/lib/recurrentes'
import type { PresupuestoResponse } from '@/types/api'
import { Cifra, Icono, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

/** El de este mes; si no hay, el de esta semana. Con varios, el último creado. */
function vigente(todos: PresupuestoResponse[], hoy: Date): PresupuestoResponse | undefined {
  const anio = hoy.getFullYear()
  const mes = hoy.getMonth() + 1
  const suyos = todos
    .filter((p) => p.anio === anio && p.mes === mes)
    .sort((a, b) => (b.fechaCreacion ?? '').localeCompare(a.fechaCreacion ?? '') || b.id - a.id)
  return suyos.find((p) => p.periodo === 'MENSUAL') ?? suyos.find((p) => p.semana === semanaDeDia(hoy.getDate(), anio, mes))
}

export default function PresupuestoWidget() {
  const { data, isLoading, isError } = usePresupuestos()
  const movs = useMovimientos()
  const { data: categorias } = useCategorias()
  const hoy = new Date()
  const p = vigente(data ?? [], hoy)

  function contenido(p: PresupuestoResponse) {
    // Los gastos fijos ya descontados no se vuelven a contar con su movimiento.
    const movimientos = (movs.data ?? []).filter((m) => !(p.descontarGastosFijos && m.pagoDe))
    const partidas = p.partidas.map((x) => ({
      ...x,
      importe: Number(x.importe),
      // Una partida sin categoría no se puede seguir: no se sabe lo gastado.
      gastado: x.categoriaId == null ? null : gastoReal(movimientos, x.categoriaId, p.anio, p.mes, p.semana),
    }))
    const seguidas = partidas.filter((x) => x.gastado !== null)
    const total = seguidas.reduce((a, x) => a + x.importe, 0)
    const quedan = Math.round((total - seguidas.reduce((a, x) => a + x.gastado!, 0)) * 100) / 100
    const tramo = p.semana == null
      ? { inicio: 1, dias: diasEnMes(p.anio, p.mes) }
      : tramoSemana(p.semana, p.anio, p.mes)
    const raya = ((hoy.getDate() - tramo.inicio + 1) / tramo.dias) * 100
    return (
      <>
        <Cifra valor={Math.abs(quedan)}>
          {quedan < 0 ? 'de más sobre' : 'por gastar de'} {formatEur(total, false)}{' '}
          {p.semana == null ? `en ${MESES_LARGOS[p.mes - 1]}` : 'esta semana'} · la raya es el día de hoy
        </Cifra>
        <Lista
          de={partidas}
          alto={52}
          clave={(x) => x.id}
          enlace={{ a: '/presupuestos', texto: 'Ver presupuesto' }}
          fila={(x) => {
            const cat = categorias?.find((c) => c.id === x.categoriaId)
            const resto = x.importe - (x.gastado ?? 0)
            return (
              <Link to="/presupuestos">
                <Icono icono={cat?.icono} color={cat?.color} />
                <span className={s.texto}>
                  <span className={s.dos}>
                    <span>{x.categoriaNombre ?? x.nombre ?? 'Partida'}</span>
                    {x.gastado === null ? <b>{formatEur(x.importe)}</b> : resto < 0
                      ? <b style={{ color: colorCifra('signo', resto) }}>{formatEur(-resto)} de más</b>
                      : <b>quedan {formatEur(resto)}</b>}
                  </span>
                  {x.gastado !== null && (
                    <span className={s.barra}>
                      <i data-mal={resto < 0 || undefined} style={{ width: `${x.importe > 0 ? Math.min(100, (x.gastado / x.importe) * 100) : x.gastado > 0 ? 100 : 0}%` }} />
                      <u style={{ left: `calc(${raya}% - 1px)` }} />
                    </span>
                  )}
                </span>
              </Link>
            )
          }}
        />
      </>
    )
  }

  return (
    <WidgetFrame>
      {isLoading || movs.isLoading ? <WidgetLoading /> : isError || movs.isError ? <WidgetError /> : !p || p.partidas.length === 0 ? (
        <WidgetEmpty
          message={p ? 'El presupuesto de este mes no tiene partidas.' : `No hay presupuesto para ${MESES_LARGOS[hoy.getMonth()]}.`}
          enlace={{ a: '/presupuestos', texto: p ? 'Añadirlas' : 'Crear uno' }}
        />
      ) : contenido(p)}
    </WidgetFrame>
  )
}
