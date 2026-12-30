import { Fragment, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMovimientosPaginados } from '@/hooks/useFinance'
import Skeleton from '@/components/ui/Skeleton'
import { notifyError } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import { hoyISO, tituloDia } from '@/lib/fecha'
import { descargarCsv, movimientosACsv, nombreFichero } from '@/lib/exportarCsv'
import { financeApi } from '@/lib/finance'
import { apiErrorMessage } from '@/lib/api'
import Select from '@/components/ui/Select'
import type { CuentaResponse, Movimiento, TipoMovimiento, TotalDia } from '@/types/api'
import PosicionesCuentaEditable from '@/components/inversiones/PosicionesCuentaEditable'
import MovimientoModal from './MovimientoModal'
import { TIPO_LABEL, TIPOS } from './tiposMovimiento'
import s from '@/pages/Movimientos.module.css'

const SIZE = 20
type SortField =
  | 'fechaTransaccion'
  | 'importe'
  | 'categoria.nombreCategoria'
  | 'tipoMovimiento'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const NOW = new Date()
const CUR_MES = String(NOW.getMonth() + 1).padStart(2, '0')
const CUR_ANIO = String(NOW.getFullYear())
// Años seleccionables: el actual y los 6 anteriores.
const ANIOS = Array.from({ length: 7 }, (_, i) => String(NOW.getFullYear() - i))
const BADGE: Record<TipoMovimiento, string> = {
  GASTO: 'bGasto',
  INGRESO: 'bIngreso',
  INVERSION: 'bInversion',
  TRANSFERENCIA: 'bTransferencia',
}

/** Fila que abre cada día: fecha, número de movimientos e ingresos menos gastos. */
function CabeceraDia({ fecha, dia }: { fecha: string | null; dia?: TotalDia }) {
  const { titulo, detalle } = fecha ? tituloDia(fecha) : { titulo: 'Sin fecha', detalle: '' }
  return (
    <tr className={s.dia}>
      <th colSpan={4} scope="rowgroup">
        <span className={s.diaTitulo}>{titulo}</span> {detalle}
        {dia && (
          <span className={s.diaCuenta}>
            {' '}· {dia.movimientos} movimiento{dia.movimientos === 1 ? '' : 's'}
          </span>
        )}
      </th>
      <td className={s.amount}>
        {dia?.total != null &&
          `${dia.total < 0 ? '−' : dia.total > 0 ? '+' : ''}${formatEur(Math.abs(dia.total))}`}
      </td>
    </tr>
  )
}

interface Props { cuenta: CuentaResponse; onBack: () => void }

export default function CuentaMovimientosDetalle({ cuenta, onBack }: Props) {
  const navigate = useNavigate()

  // Filtros, orden y paginación (server-side, acotado a esta cuenta)
  const [fTipo, setFTipo] = useState<'TODOS' | TipoMovimiento>('TODOS')
  const [fMes, setFMes] = useState(CUR_MES)
  const [fAnio, setFAnio] = useState(CUR_ANIO)
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [sortField, setSortField] = useState<SortField>('fechaTransaccion')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  // Modal: 'alta' = movimiento nuevo, un movimiento = editarlo.
  const [modal, setModal] = useState<'alta' | Movimiento | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const filtros = {
    sort: `${sortField},${sortDir}`,
    cuentaId: cuenta.id,
    tipo: fTipo === 'TODOS' ? undefined : fTipo,
    anio: fAnio === '' ? undefined : Number(fAnio),
    mes: fMes === '' ? undefined : Number(fMes),
    q: q || undefined,
  }
  const query = useMovimientosPaginados({ page, size: SIZE, ...filtros })

  // Exporta todo lo que cumple los filtros, no solo la página que se ve.
  const [exportando, setExportando] = useState(false)
  async function exportar() {
    setExportando(true)
    try {
      const todos: Movimiento[] = []
      for (let p = 0, total = 1; p < total; p++) {
        const r = await financeApi.movimientosPaginados({ page: p, size: 500, ...filtros })
        todos.push(...r.contenido)
        total = r.totalPaginas
      }
      descargarCsv(movimientosACsv(todos), `${nombreFichero(cuenta.nombreCuenta)}-${hoyISO()}.csv`)
    } catch (error) {
      notifyError(error)
    } finally {
      setExportando(false)
    }
  }

  const data = query.data
  const rows = data?.contenido ?? []
  const totalPaginas = data?.totalPaginas ?? 0
  const totalElementos = data?.totalElementos ?? 0
  const ingresos = data?.ingresos ?? 0
  const gastos = data?.gastos ?? 0
  const diferencia = data?.diferencia ?? 0

  // Ordenada por fecha, la lista va agrupada por día. Los totales vienen del
  // back porque un día puede seguir en la página siguiente.
  const porDia = sortField === 'fechaTransaccion'
  const totalesDia = new Map((data?.dias ?? []).map((d) => [d.fecha, d]))

  function cambiarFiltro(fn: () => void) {
    fn()
    setPage(0)
  }
  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(0)
  }
  function sortInd(field: SortField) {
    const active = sortField === field
    return (
      <span className={s.sortArrow} data-active={active ? 'true' : undefined}>
        {active ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    )
  }

  if (query.isLoading && !data) {
    return (
      <div>
        <div className={s.header} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <Skeleton width={180} height={24} />
            <Skeleton width={200} height={13} style={{ marginTop: 6 }} />
          </div>
          <Skeleton width={90} height={32} radius="var(--r-md)" />
        </div>
        <div className={s.kpis}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={s.kpi}>
              <Skeleton width={90} height={11} />
              <Skeleton width={110} height={24} style={{ marginTop: 10 }} />
            </div>
          ))}
        </div>
        <div className={`card ${s.cardBlock}`}>
          <Skeleton width={140} height={13} style={{ marginBottom: 16 }} />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} width="100%" height={34} style={{ marginBottom: 8 }} />
          ))}
        </div>
      </div>
    )
  }
  if (query.isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(query.error)}</p>

  return (
    <div>
      <div className={s.header} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div><h1 style={{ marginBottom: 0 }}>{cuenta.nombreCuenta}</h1><p style={{ marginTop: 2 }}>Movimientos de esta cuenta</p></div>
        <button type="button" className={s.btnGhost} onClick={onBack}>← {cuenta.tipo === 'INVERSION' ? cuenta.nombreCuenta : 'Cuentas'}</button>
      </div>
      <div className={s.kpis}>
        <div className={s.kpi}><div className={s.kpiLabel}>Saldo actual</div><div className={s.kpiValue}>{formatEur(cuenta.saldo)}</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Ingresos</div><div className={s.kpiValue} style={{ color: 'var(--up)' }}>{formatEur(ingresos)}</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Gastos</div><div className={s.kpiValue} style={{ color: 'var(--down)' }}>{formatEur(gastos)}</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Diferencia</div><div className={s.kpiValue} style={{ color: diferencia >= 0 ? 'var(--up)' : 'var(--down)' }}>{formatEur(diferencia)}</div></div>
      </div>
      {cuenta.tipo === 'INVERSION' && <PosicionesCuentaEditable cuentaId={cuenta.id} />}
      <div className={`card ${s.cardBlock}`}>
        <div className={s.cardHead}>
          <div className="sec-title" style={{ marginBottom: 0 }}>Historial ({totalElementos})</div>
          <button type="button" className={s.btn} onClick={() => setModal('alta')}>
            + Añadir movimiento
          </button>
          <button type="button" className={s.btnGhost} onClick={() => navigate(`/cuentas/${cuenta.id}/importar`)}>
            Importar CSV
          </button>
          <button
            type="button"
            className={s.btnGhost}
            onClick={exportar}
            disabled={exportando || totalElementos === 0}
          >
            {exportando ? 'Exportando…' : 'Exportar CSV'}
          </button>
          <div className={s.filters}>
            <div className={s.filterSelect}>
              <Select
                value={fTipo}
                options={[
                  { value: 'TODOS', label: 'Todos los tipos' },
                  ...TIPOS.map((t) => ({ value: t, label: TIPO_LABEL[t] })),
                ]}
                onChange={(v) => cambiarFiltro(() => setFTipo(v))}
                ariaLabel="Filtrar por tipo"
              />
            </div>
            <div className={s.filterSelect}>
              <Select
                value={fMes}
                options={[
                  { value: '', label: 'Todos los meses' },
                  ...MESES.map((mes, idx) => ({
                    value: String(idx + 1).padStart(2, '0'),
                    label: mes,
                  })),
                ]}
                onChange={(v) => cambiarFiltro(() => setFMes(v))}
                ariaLabel="Filtrar por mes"
              />
            </div>
            <div className={s.filterSelect}>
              <Select
                value={fAnio}
                options={[
                  { value: '', label: 'Todos los años' },
                  ...ANIOS.map((y) => ({ value: y, label: y })),
                ]}
                onChange={(v) => cambiarFiltro(() => setFAnio(v))}
                ariaLabel="Filtrar por año"
              />
            </div>
            <input type="text" placeholder="Buscar…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {rows.length === 0 ? (
          <p className={s.empty}>No hay movimientos con estos filtros.</p>
        ) : (
          <table className={`${s.movTable} ${porDia ? s.porDia : ''}`} style={{ tableLayout: 'fixed' }}>
            <thead>
              <tr>
                <th className={s.sortable} onClick={() => toggleSort('fechaTransaccion')}>
                  Fecha{sortInd('fechaTransaccion')}
                </th>
                <th>Descripción</th>
                <th className={s.sortable} onClick={() => toggleSort('categoria.nombreCategoria')}>
                  Categoría{sortInd('categoria.nombreCategoria')}
                </th>
                <th className={s.sortable} onClick={() => toggleSort('tipoMovimiento')}>
                  Tipo{sortInd('tipoMovimiento')}
                </th>
                <th className={s.sortable} onClick={() => toggleSort('importe')}>
                  Importe{sortInd('importe')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const nuevoDia = porDia && (i === 0 || rows[i - 1].fechaTransaccion !== m.fechaTransaccion)
                // El importe ya se guarda con signo, así que el sentido sale de
                // ahí y no del tipo: en una transferencia depende del apunte.
                const negativo = Number(m.importe) < 0
                // La contraparte del traspaso va en la descripción: una
                // transferencia no tiene categoría, y lo que interesa leer de un
                // vistazo es hacia (o desde) qué cuenta se ha movido el dinero.
                const descripcion =
                  m.tipoMovimiento === 'TRANSFERENCIA'
                    ? [
                        `${negativo ? '→' : '←'} ${m.cuentaContrapartidaNombre ?? 'otra cuenta'}`,
                        m.descripcion,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : m.descripcion || '—'
                return (
                  <Fragment key={m.id}>
                    {nuevoDia && (
                      <CabeceraDia fecha={m.fechaTransaccion} dia={totalesDia.get(m.fechaTransaccion)} />
                    )}
                    <tr onClick={() => setModal(m)}>
                      <td data-label="Fecha">{porDia ? null : (m.fechaTransaccion ?? '—')}</td>
                      <td data-label="Descripción">{descripcion}</td>
                      <td data-label="Categoría">{m.categoriaNombre ?? '—'}</td>
                      <td data-label="Tipo"><span className={`${s.badge} ${s[BADGE[m.tipoMovimiento]]}`}>{TIPO_LABEL[m.tipoMovimiento]}</span></td>
                      <td data-label="Importe" className={s.amount} style={{ color: negativo ? 'var(--down)' : 'var(--up)' }}>{negativo ? '−' : '+'}{formatEur(Math.abs(m.importe), true)}</td>
                    </tr>
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        )}

        {totalElementos > 0 && (
          <div className={s.pager}>
            <span className={s.pagerInfo}>
              {totalElementos} movimiento{totalElementos === 1 ? '' : 's'} · página {page + 1} de {Math.max(1, totalPaginas)}
            </span>
            <div className={s.pagerBtns}>
              <button type="button" className={s.pageBtn} disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Anterior</button>
              <button type="button" className={s.pageBtn} disabled={page >= totalPaginas - 1} onClick={() => setPage((p) => p + 1)}>Siguiente</button>
            </div>
          </div>
        )}
      </div>
      {modal && (
        <MovimientoModal
          cuentaId={cuenta.id}
          movimiento={modal === 'alta' ? undefined : modal}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
