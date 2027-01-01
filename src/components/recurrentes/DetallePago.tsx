import { useState } from 'react'
import { Line } from 'react-chartjs-2'
import { useEliminarRecurrente } from '@/hooks/useFinance'
import { useTheme } from '@/context/ThemeContext'
import Modal from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { colorCifra } from '@/lib/cifras'
import { chartTheme } from '@/lib/chartSetup'
import { notifyOk, notifyError } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import { evolucion, fechaCorta, mayuscula, mesLargo, ultimosCobros } from '@/lib/recurrentes'
import type { GastoRecurrenteResponse } from '@/types/api'
import type { AbrirVentana } from './comun'
import { EstadoPago, ImporteCobro } from './PagosMes'
import s from './Recurrentes.module.css'

type Props = { rec: GastoRecurrenteResponse; abrir: AbrirVentana; onClose: () => void }

/** Ficha de un pago: historial de precios, altas y bajas, y sus acciones. */
export default function DetallePago({ rec, abrir, onClose }: Props) {
  const { theme } = useTheme()
  const confirm = useConfirm()
  const eliminar = useEliminarRecurrente()
  const [tab, setTab] = useState<'pagos' | 'precio' | 'periodos'>('pagos')
  const t = chartTheme()
  const variable = rec.tipoImporte === 'VARIABLE'
  const hist = evolucion(rec)
  // Del más reciente al más antiguo: lo último es lo que suele interesar.
  const filas = hist
    .map((h, i) => ({ ...h, diff: i ? h.importe - hist[i - 1].importe : null }))
    .reverse()
  const periodos = [...rec.periodos].reverse()
  const cobros = ultimosCobros(rec, 12)

  async function borrar() {
    const ok = await confirm({
      title: `Eliminar ${rec.nombre}`,
      message: (
        <>
          Se borra también su historial y no se puede deshacer. Los movimientos con los que lo has pagado se
          quedan. Si solo has dejado de pagarlo,
          desactívalo con el interruptor de la lista.
        </>
      ),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      onClose()
      await eliminar.mutateAsync(rec.id)
      notifyOk(`${rec.nombre} eliminado`)
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={560}
      title={rec.nombre}
      footer={
        <div className={s.pieDetalle}>
          <button type="button" className="btn-ghost btn-ghost-danger" onClick={borrar} disabled={eliminar.isPending}>
            Eliminar
          </button>
          <button type="button" className="btn-ghost" onClick={() => abrir({ tipo: 'editar', id: rec.id })}>
            Editar
          </button>
          <button
            type="button"
            className={s.btn}
            data-autofocus
            onClick={() => abrir({ tipo: variable ? 'importe' : 'precio', id: rec.id })}
          >
            {variable ? 'Importe del mes' : 'Nuevo precio'}
          </button>
        </div>
      }
    >
      <p className={s.modalSub}>
        {rec.categoriaNombre ?? 'Sin categoría'} · {rec.frecuencia === 'ANUAL' ? 'Anual' : 'Mensual'}
        {variable && ' · Importe variable'} ·{' '}
        {rec.active
          ? `Próximo pago: ${rec.fechaProximoPago ? fechaCorta(rec.fechaProximoPago) : '—'}`
          : 'Dado de baja'}
      </p>

      {hist.length > 1 && (
        <div className={s.histChart}>
          <Line
            key={`${theme}-${rec.id}`}
            data={{
              labels: hist.map((h) => fechaCorta(h.fecha)),
              datasets: [
                {
                  label: 'Precio',
                  data: hist.map((h) => h.importe),
                  borderColor: '#2f81f7',
                  backgroundColor: 'rgba(47, 129, 247, 0.15)',
                  fill: true,
                  // Un precio fijo salta de un valor a otro; no sube poco a poco.
                  stepped: !variable,
                  pointRadius: 4,
                  pointBackgroundColor: '#2f81f7',
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (c) => ` ${formatEur(Number(c.parsed.y), true)}` } },
              },
              scales: {
                x: { grid: { display: false }, ticks: { color: t.tick, font: { size: 11 } } },
                y: { grid: { color: t.grid }, ticks: { color: t.tick, font: { size: 11 } } },
              },
            }}
          />
        </div>
      )}

      <Tabs
        className={s.detailTabs}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pagos', label: 'Pagos' },
          { value: 'precio', label: 'Historial de precios' },
          { value: 'periodos', label: 'Altas y bajas' },
        ]}
      />

      {tab === 'pagos' ? (
        cobros.length === 0 ? (
          <p className={s.hint}>Todavía no ha llegado el primer pago.</p>
        ) : (
          <>
            <ul className={s.listaPagos}>
              {cobros.map((c) => {
                const anio = Number(c.fecha.slice(0, 4))
                const mes = Number(c.fecha.slice(5, 7)) - 1
                return (
                  <li key={c.fecha}>
                    <span>{mayuscula(mesLargo(c.fecha.slice(0, 7)))}</span>
                    <ImporteCobro cobro={c} />
                    <EstadoPago cobro={c} onClick={() => abrir({ tipo: 'pago', id: rec.id, anio, mes })} />
                  </li>
                )
              })}
            </ul>
            <p className={s.hint}>
              «Sin enlazar» no quiere decir que no se pagara: no consta con qué movimiento.
            </p>
          </>
        )
      ) : tab === 'precio' ? (
        filas.length === 0 ? (
          <p className={s.hint}>Todavía no hay precios guardados.</p>
        ) : (
          <table className={s.histTable}>
            <thead>
              <tr>
                <th>{variable ? 'Recibo' : 'Desde'}</th>
                <th>Importe</th>
                <th>Cambio</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((h) => (
                <tr key={h.fecha + h.importe}>
                  <td>{fechaCorta(h.fecha)}</td>
                  <td>{formatEur(h.importe, true)}</td>
                  <td style={{ color: colorCifra('subida', h.diff) }}>
                    {h.diff === null ? 'Inicial' : `${h.diff > 0 ? '+' : ''}${formatEur(h.diff, true)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <table className={s.histTable}>
          <thead>
            <tr>
              <th>Alta</th>
              <th>Baja</th>
              <th>Último pago</th>
            </tr>
          </thead>
          <tbody>
            {periodos.map((p) => (
              <tr key={p.id}>
                <td>{fechaCorta(p.fechaInicio)}</td>
                <td>{p.fechaFin ? fechaCorta(p.fechaFin) : 'En curso'}</td>
                <td>{p.fechaUltimoPago ? fechaCorta(p.fechaUltimoPago) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  )
}
