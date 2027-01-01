import { useRef, useState } from 'react'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import { esTransferencia, fechaCorta, sentido } from '@/components/movimientos/comun'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useCategorias, useMovimientos } from '@/hooks/useFinance'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import type { Movimiento } from '@/types/api'
import { Encima, Icono, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

/** Más no caben en un widget; para verlos todos está Movimientos. */
const CUANTOS = 14

export default function UltimosMovimientosWidget() {
  const { data, isLoading, isError } = useMovimientos()
  const { data: categorias } = useCategorias()
  const confirm = useConfirm()
  // Como en Movimientos: en pantallas estrechas el detalle es una ventana.
  const estrecha = useMediaQuery('(max-width: 1023px)')
  const [abierto, setAbierto] = useState<Movimiento | null>(null)
  const sucio = useRef(false)

  // Una transferencia son dos apuntes: basta con el que sale.
  const ultimos = (data ?? [])
    .filter((m) => !(esTransferencia(m) && m.transferenciaId && Number(m.importe) > 0))
    .sort((a, b) => b.fechaTransaccion.localeCompare(a.fechaTransaccion) || b.id - a.id)
    .slice(0, CUANTOS)
  // Con lo último guardado, que puede haber cambiado desde que se abrió.
  const movimiento = abierto && (data?.find((m) => m.id === abierto.id) ?? null)

  function cerrar() {
    sucio.current = false
    setAbierto(null)
  }
  async function abrir(m: Movimiento) {
    if (abierto && sucio.current && !(await confirm({
      title: 'Cambios sin guardar',
      message: 'En el panel hay cambios que no has guardado. ¿Los descartas?',
      confirmText: 'Descartar',
      cancelText: 'Seguir editando',
    }))) return
    sucio.current = false
    setAbierto(m)
  }

  const detalle = movimiento && (
    <MovimientoModal
      key={JSON.stringify(movimiento)}
      movimiento={movimiento}
      enPanel={!estrecha}
      onSucio={() => (sucio.current = true)}
      onClose={cerrar}
    />
  )

  return (
    <WidgetFrame>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : ultimos.length === 0 ? (
        <WidgetEmpty message="Todavía no hay movimientos." enlace={{ a: '/movimientos', texto: 'Ir a Movimientos' }} />
      ) : (
        <Lista
          de={ultimos}
          alto={48}
          clave={(m) => m.id}
          enlace={{ a: '/movimientos', texto: 'Ver todos' }}
          fila={(m) => {
            const cat = categorias?.find((c) => c.id === m.categoriaId)
            const traspaso = esTransferencia(m)
            const v = Number(m.importe)
            const { de, a } = sentido(m)
            const nombre = traspaso ? `De ${de} a ${a}` : (m.categoriaNombre ?? 'Sin categoría')
            return (
              <button type="button" onClick={() => void abrir(m)}>
                <Icono icono={cat?.icono} color={cat?.color} si={traspaso ? 'arrow-repeat' : 'receipt'} />
                <span className={s.texto}>
                  <span>{m.descripcion || nombre}</span>
                  <small>{m.descripcion ? `${nombre} · ` : ''}{fechaCorta(m.fechaTransaccion)}</small>
                </span>
                <span className={s.valor}>
                  <b style={{ color: traspaso || (v > 0 && m.tipoMovimiento !== 'INGRESO') ? undefined : colorCifra('signo', v) }}>
                    {traspaso ? formatEur(Math.abs(v)) : `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatEur(Math.abs(v))}`}
                  </b>
                </span>
              </button>
            )
          }}
        />
      )}
      {detalle && (estrecha ? detalle : <Encima>{detalle}</Encima>)}
    </WidgetFrame>
  )
}
