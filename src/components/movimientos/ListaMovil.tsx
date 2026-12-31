import { Fragment } from 'react'
import type { Movimiento, TotalDia } from '@/types/api'
import { Importe, TituloDia, TotalDelDia } from './CabeceraDia'
import { esTransferencia, fechaCorta, sentido } from './comun'
import s from './Movimientos.module.css'

interface Props {
  filas: Movimiento[]
  dias: Map<string, TotalDia>
  porDia: boolean
  todas: boolean
  /** Marcando varios: tocar una fila la marca en vez de abrirla. */
  marcando: boolean
  marcados: Set<number>
  onMarcar: (ms: Movimiento[], marcado: boolean) => void
  onAbrir: (m: Movimiento) => void
}

/** La lista en pantallas estrechas: dos líneas por movimiento; al tocarlo se abre el detalle. */
export default function ListaMovil({ filas, dias, porDia, todas, marcando, marcados, onMarcar, onAbrir }: Props) {
  return (
    <div className={s.movil}>
      {filas.map((m, i) => {
        const marcado = marcados.has(m.id)
        const transferencia = esTransferencia(m)
        const { de, a } = sentido(m)
        const debajo = transferencia
          ? ['Transferencia', `${de} → ${a}`]
          : [m.categoriaNombre ?? 'Sin categoría', todas ? m.cuentaNombre : null, m.huchaNombre ? `con ${m.huchaNombre}` : null, m.pagoDe ? `↻ ${m.pagoDe.nombre}` : null]
        return (
          <Fragment key={m.id}>
            {porDia && (i === 0 || filas[i - 1].fechaTransaccion !== m.fechaTransaccion) && (
              <div className={s.movilDia} role="heading" aria-level={3}>
                <span>
                  <TituloDia fecha={m.fechaTransaccion} />
                </span>
                <span className={s.movilTotal}>
                  <TotalDelDia dia={dias.get(m.fechaTransaccion)} />
                </span>
              </div>
            )}
            <button
              type="button"
              className={s.movilFila}
              aria-pressed={marcando ? marcado : undefined}
              onClick={() => (marcando ? onMarcar([m], !marcado) : onAbrir(m))}
            >
              {marcando && <span className={s.movilMarca} data-marcada={marcado || undefined} aria-hidden="true" />}
              <span className={s.movilTexto}>
                <span>{m.descripcion || m.categoriaNombre || 'Transferencia'}</span>
                <small>
                  {[porDia ? null : fechaCorta(m.fechaTransaccion), ...debajo].filter(Boolean).join(' · ')}
                </small>
              </span>
              <span className={s.movilImporte}>
                <Importe importe={m.importe} neutro={transferencia && todas} />
              </span>
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}
