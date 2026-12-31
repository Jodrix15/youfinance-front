import {
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { Doughnut } from 'react-chartjs-2'
import {
  useDeudas,
  useEliminarDeuda,
  useResumenDeuda,
} from '@/hooks/useFinance'
import { useTheme } from '@/context/ThemeContext'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import { notifyOk, notifyError } from '@/lib/notify'
import { PALETTE, chartTheme } from '@/lib/chartSetup'
import { formatEur, formatPct } from '@/lib/format'
import { apiErrorMessage } from '@/lib/api'
import { tipoDeudaLabel } from '@/lib/tiposDeuda'
import DeudaModal from '@/components/deudas/DeudaModal'
import PagarDeudaModal from '@/components/deudas/PagarDeudaModal'
import type { DeudaResponse } from '@/types/api'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import s from './Deudas.module.css'

export default function Deudas() {
  const { theme } = useTheme()
  const confirm = useConfirm()
  const { data: deudas, isLoading, isError, error } = useDeudas()
  const { data: resumen, isLoading: resumenLoading } = useResumenDeuda()
  const eliminarDeuda = useEliminarDeuda()

  // undefined = modal cerrado; null = alta; una deuda = su edición.
  const [editando, setEditando] = useState<DeudaResponse | null | undefined>(undefined)
  // Deuda que se está pagando desde una cuenta (null = modal cerrado).
  const [pagando, setPagando] = useState<DeudaResponse | null>(null)

  // Arrastrar-para-desplazar la fila de tarjetas de deuda
  const gridRef = useRef<HTMLDivElement>(null)
  const drag = useRef({ down: false, startX: 0, scrollLeft: 0 })
  function onGridDown(e: ReactMouseEvent) {
    const el = gridRef.current
    if (!el) return
    drag.current = { down: true, startX: e.pageX, scrollLeft: el.scrollLeft }
    el.classList.add(s.dragging)
  }
  function onGridMove(e: ReactMouseEvent) {
    if (!drag.current.down || !gridRef.current) return
    e.preventDefault()
    gridRef.current.scrollLeft = drag.current.scrollLeft - (e.pageX - drag.current.startX)
  }
  function endGridDrag() {
    if (!drag.current.down) return
    drag.current.down = false
    gridRef.current?.classList.remove(s.dragging)
  }

  if (isLoading || resumenLoading) {
    return (
      <div>
        <div className={s.header}>
          <Skeleton width={140} height={26} />
          <Skeleton width={320} height={14} style={{ marginTop: 8 }} />
        </div>
        <div className={s.kpis}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={s.kpi}>
              <Skeleton width={90} height={11} />
              <Skeleton width={110} height={24} style={{ marginTop: 10 }} />
            </div>
          ))}
        </div>
        <div className={`card ${s.cardBlock}`}>
          <Skeleton width={120} height={13} style={{ marginBottom: 16 }} />
          <div style={{ display: 'flex', gap: 12 }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} width={340} height={168} radius="var(--r-lg)" />
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const list: DeudaResponse[] = deudas ?? []
  const totalPendiente = resumen?.totalPendiente ?? 0
  const totalPagado = resumen?.totalPagado ?? 0
  const totalConIntereses = resumen?.totalConIntereses ?? 0
  const gastoMensual = resumen?.gastoMensualEstimado ?? 0
  const numeroDeudas = resumen?.numeroDeudas ?? list.length

  const t = chartTheme()

  const doughnut = {
    labels: list.map((d) => d.nombreDeuda),
    datasets: [
      {
        data: list.map((d) => Number(d.cantidadPendiente || 0)),
        backgroundColor: list.map((_, idx) => PALETTE[idx % PALETTE.length]),
        borderColor: t.border,
        borderWidth: 2,
      },
    ],
  }

  async function deleteDeuda(d: DeudaResponse) {
    const ok = await confirm({
      title: 'Eliminar deuda',
      message: (
        <>
          ¿Seguro que quieres eliminar la deuda <strong>{d.nombreDeuda}</strong>?
          Esta acción no se puede deshacer.
        </>
      ),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await eliminarDeuda.mutateAsync(d.id)
      notifyOk('Deuda eliminada')
    } catch (err) {
      notifyError(err)
    }
  }

  const saving = eliminarDeuda.isPending

  return (
    <div>
      <StatGrid>
        <StatCard label="Deuda pendiente" value={formatEur(totalPendiente)} color="var(--down)" />
        <StatCard label="Total pagado" value={formatEur(totalPagado)} color="var(--up)" />
        <StatCard label="Total con intereses" value={formatEur(totalConIntereses)} />
        <StatCard label="Gasto mensual estimado" value={formatEur(gastoMensual)} />
        <StatCard label="Nº de deudas" value={numeroDeudas} />
      </StatGrid>

      {list.length > 0 && (
        <div className={s.charts}>
          <div className="card">
            <div className="sec-title">Reparto de deuda pendiente</div>
            <div className={s.chartBox}>
              <Doughnut
                key={`d-${theme}`}
                data={doughnut}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: t.tick, boxWidth: 12, font: { size: 11 } },
                    },
                    tooltip: {
                      callbacks: {
                        label: (c) => {
                          const arr = c.dataset.data as number[]
                          const tot = arr.reduce((a, b) => a + Number(b || 0), 0)
                          const pct = tot ? (Number(c.parsed) / tot) * 100 : 0
                          return ` ${c.label}: ${formatEur(c.parsed)} · ${formatPct(pct)}`
                        },
                      },
                    },
                  },
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div className={`card ${s.cardBlock}`}>
        <div className="block-head">
          <div className="sec-title">Mis deudas</div>
          <button type="button" className={s.btn} onClick={() => setEditando(null)} disabled={saving}>
            + Añadir deuda
          </button>
        </div>
        {list.length === 0 ? (
          <EmptyState
            message="No tienes deudas registradas. Añade la primera para llevar el control de lo que debes."
            actionLabel="Añadir tu primera deuda"
            onAction={() => setEditando(null)}
          />
        ) : (
          <div
            className={s.debtGrid}
            ref={gridRef}
            onMouseDown={onGridDown}
            onMouseMove={onGridMove}
            onMouseUp={endGridDrag}
            onMouseLeave={endGridDrag}
          >
            {list.map((d) => {
              const totalDeuda = Number(d.importeTotal || 0)
              const pagado = Number(d.cantidadPagada || 0)
              const pct = totalDeuda > 0 ? Math.min(100, (pagado / totalDeuda) * 100) : 0
              const year = d.fechaVencimiento ? d.fechaVencimiento.slice(0, 4) : null
              return (
                <div key={d.id} className={s.debtCard}>
                  <div className={s.debtTop}>
                    <div>
                      <div className={s.debtName}>{d.nombreDeuda}</div>
                      <div className={s.debtAcreedor}>
                        {[tipoDeudaLabel(d.tipo), d.acreedor].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    {d.interes != null && (
                      <span className={s.badge}>{formatPct(d.interes)} de interés total</span>
                    )}
                  </div>
                  <div className={s.debtAmount}>{formatEur(d.cantidadPendiente)}</div>
                  <div className={s.debtMeta}>
                    {year ? `Finaliza en ${year}` : 'Sin fecha de vencimiento'}
                  </div>
                  <div className={s.progressTrack}>
                    <div className={s.progressFill} style={{ width: `${pct}%` }} />
                  </div>
                  <div className={s.debtFooter}>
                    <span>Pagado {Math.round(pct)}%</span>
                    <span>Total {formatEur(totalDeuda)}</span>
                  </div>
                  <div className="card-actions">
                    {Number(d.cantidadPendiente) > 0 && (
                      <button
                        type="button"
                        className="btn-card"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => setPagando(d)}
                        disabled={saving}
                      >
                        Pagar
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-card"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={() => setEditando(d)}
                      disabled={saving}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className={s.cardDeleteBtn}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={() => deleteDeuda(d)}
                      disabled={saving}
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <PagarDeudaModal deuda={pagando} onClose={() => setPagando(null)} />

      {editando !== undefined && <DeudaModal deuda={editando} onClose={() => setEditando(undefined)} />}
    </div>
  )
}
