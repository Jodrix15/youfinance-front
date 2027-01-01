import { Fragment } from 'react'
import type { Movimiento, MovimientoDeHucha, TotalDia } from '@/types/api'
import { Importe, TituloDia, TotalDelDia } from './CabeceraDia'
import { formatEur } from '@/lib/format'
import { enPrestamos, esTransferencia, fechaCorta, juntar, sentido, textoHucha } from './comun'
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
  deHuchas?: MovimientoDeHucha[]
  dir?: 'asc' | 'desc'
  onHucha?: (hucha: number, apunte: string) => void
}

/** La lista en pantallas estrechas: dos líneas por movimiento; al tocarlo se abre el detalle. */
export default function ListaMovil({ filas, dias, porDia, todas, marcando, marcados, onMarcar, onAbrir, deHuchas, dir, onHucha }: Props) {
  return (
    <div className={s.movil}>
      {juntar(filas, deHuchas, dir).map(({ fecha, m, h }, i, lista) => {
        const dia = porDia && (i === 0 || lista[i - 1].fecha !== fecha) && (
          <div className={s.movilDia} role="heading" aria-level={3}>
            <span>
              <TituloDia fecha={fecha} />
            </span>
            <span className={s.movilTotal}>
              <TotalDelDia dia={dias.get(fecha)} />
            </span>
          </div>
        )
        if (!m)
          return (
            <Fragment key={`h${h!.id}`}>
              {dia}
              <button type="button" className={`${s.movilFila} ${s.deHucha}`} onClick={() => onHucha?.(h!.huchaId, `m${h!.id}`)}>
                <span className={s.movilTexto}>
                  <span>{h!.descripcion || textoHucha(h!)}</span>
                  <small>{[h!.descripcion && textoHucha(h!), 'no cambia el saldo'].filter(Boolean).join(' · ')}</small>
                </span>
                <span className={s.movilImporte}>{formatEur(Math.abs(Number(h!.importe)))}</span>
              </button>
            </Fragment>
          )
        const marcado = marcados.has(m.id)
        const transferencia = esTransferencia(m)
        const { de, a } = sentido(m)
        const prestado = enPrestamos(m)
        const debajo = transferencia
          ? ['Transferencia', `${de} → ${a}`]
          : [prestado?.categoria ?? m.categoriaNombre ?? 'Sin categoría', todas ? m.cuentaNombre : null, m.huchaNombre ? `con ${m.huchaNombre}` : null, m.pagoDe ? `↻ ${m.pagoDe.nombre}` : null]
        return (
          <Fragment key={m.id}>
            {dia}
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
                {prestado && <small className={s.etiquetaPrestamo}>{prestado.etiqueta}</small>}
              </span>
              <span className={s.movilImporte}>
                <Importe importe={m.importe} neutro={transferencia && todas} nota={prestado?.nota} />
              </span>
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}
