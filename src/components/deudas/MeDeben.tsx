import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { usePrestamos } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import CobrarModal from './CobrarModal'
import PanelPrestamo from './PanelPrestamo'
import PrestamoModal from './PrestamoModal'
import TablaPrestamos from './TablaPrestamos'
import { sumar } from './comun'
import { prepararPrestamos, totalMeDeben } from './prestamos'
import { usePanel } from './usePanel'
import lado from '@/components/inversiones/Cartera.module.css'
import s from './Deudas.module.css'

/** Lo que le deben al usuario: dinero prestado o pagado por otros. */
export default function MeDeben() {
  const { data, isLoading, error } = usePrestamos()
  const { vista, ir, clave, panel, onSucio } = usePanel()
  const [nuevo, setNuevo] = useState(false)
  const [cobrando, setCobrando] = useState<number | null>(null)
  const prestamos = useMemo(() => prepararPrestamos(data ?? []), [data])

  // Uno en concreto, pedido desde un movimiento (?prestamo=3).
  const [params, setParams] = useSearchParams()
  const pedido = Number(params.get('prestamo'))
  useEffect(() => {
    if (!pedido || !data) return
    if (data.some((p) => p.id === pedido)) void ir({ id: pedido })
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido, data])

  if (isLoading)
    return (
      <div className={s.carga}>
        {[90, 260].map((alto) => <Skeleton key={alto} height={alto} radius="var(--r-lg)" />)}
      </div>
    )
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const vivos = prestamos.filter((p) => p.pendiente > 0)
  const tarde = vivos.filter((p) => p.tarde)
  const personas = new Set(vivos.map((p) => p.quien)).size
  const abierto = prestamos.find((p) => p.id === vista?.id)
  const cobrado = prestamos.find((p) => p.id === cobrando)

  return (
    <>
      <div className={`${lado.cuerpo} pantalla-cuerpo`} data-panel={abierto ? true : undefined}>
        <div className={`${s.zona} pantalla-scroll`}>
          {prestamos.length === 0 ? (
            <div className="card">
              <EmptyState
                message="Nadie te debe nada. Apunta aquí lo que prestas, o márcalo en un movimiento cuando pagues por otros."
                actionLabel="Apuntar lo que me deben"
                onAction={() => setNuevo(true)}
              />
            </div>
          ) : (
            <>
              <div className={s.tres}><StatGrid>
                <StatCard label="Te deben" value={formatEur(totalMeDeben(prestamos))} hint={`${personas} ${personas === 1 ? 'persona' : 'personas'} · no cuenta en tu patrimonio`} />
                <StatCard label="Te han devuelto" value={formatEur(sumar(prestamos, (p) => p.devuelto))} hint={`de ${formatEur(sumar(prestamos, (p) => p.importe))}`} />
                <StatCard label="Con la fecha pasada" value={formatEur(sumar(tarde, (p) => p.pendiente))} hint={`${tarde.length} ${tarde.length === 1 ? 'préstamo' : 'préstamos'}`} />
              </StatGrid></div>
              <TablaPrestamos
                prestamos={prestamos}
                abierto={abierto?.id}
                onAbrir={(id) => void ir({ id })}
                onCobrar={(p) => setCobrando(p.id)}
                onNuevo={() => setNuevo(true)}
              />
            </>
          )}
        </div>
        {vista && abierto && (
          <div ref={panel} className={lado.panel}>
            {vista.editar ? (
              <PrestamoModal
                key={clave}
                prestamo={abierto}
                onSucio={onSucio}
                onVolver={() => void ir({ id: abierto.id })}
                onGuardado={(id) => void ir({ id }, true)}
                onClose={() => void ir(null)}
              />
            ) : (
              <PanelPrestamo
                key={clave}
                prestamo={abierto}
                onCobrar={() => setCobrando(abierto.id)}
                onEditar={() => void ir({ id: abierto.id, editar: true })}
                onClose={() => void ir(null)}
              />
            )}
          </div>
        )}
      </div>
      {cobrado && <CobrarModal prestamo={cobrado} onClose={() => setCobrando(null)} />}
      {nuevo && <PrestamoModal onClose={() => setNuevo(false)} onGuardado={(id) => { setNuevo(false); void ir({ id }) }} />}
    </>
  )
}
