import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DeudaModal from './DeudaModal'
import GraficoDeudas from './GraficoDeudas'
import PagarDeudaModal from './PagarDeudaModal'
import PanelDeuda from './PanelDeuda'
import TablaDeudas from './TablaDeudas'
import { preparar, sumar, textoAvance } from './comun'
import { usePanel } from './usePanel'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { useDeudas, useResumenDeuda } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import type { DeudaResponse } from '@/types/api'
import lado from '@/components/inversiones/Cartera.module.css'
import s from './Deudas.module.css'

/** Lo que se debe: resumen, gráfico y tabla. Cada deuda se ve y se edita en el panel de al lado. */
export default function Debo() {
  const { data, isLoading, error } = useDeudas()
  const resumen = useResumenDeuda()
  const { vista, ir, clave, panel, onSucio } = usePanel()
  const [nueva, setNueva] = useState(false)
  // Deuda que se está pagando desde una cuenta (null = ventana cerrada).
  const [pagando, setPagando] = useState<DeudaResponse | null>(null)

  const deudas = useMemo(() => preparar(data ?? []), [data])

  // Una en concreto, pedida desde otra pantalla (?deuda=3).
  const [params, setParams] = useSearchParams()
  const pedida = Number(params.get('deuda'))
  useEffect(() => {
    if (!pedida || !data) return
    if (data.some((d) => d.id === pedida)) void ir({ id: pedida })
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedida, data])

  if (isLoading || resumen.isLoading)
    return (
      <div className={s.carga}>
        {[90, 302, 260].map((alto) => <Skeleton key={alto} height={alto} radius="var(--r-lg)" />)}
      </div>
    )
  const fallo = error ?? resumen.error
  if (fallo) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(fallo)}</p>

  const vivas = deudas.filter((d) => d.pendiente > 0)
  const saldadas = deudas.length - vivas.length
  const pagado = Number(resumen.data?.totalPagado ?? 0)
  const total = Number(resumen.data?.totalConIntereses ?? 0)
  const abierta = deudas.find((d) => d.id === vista?.id)
  const ver = (id: number) => void ir({ id })

  return (
    <>
      <div className={`${lado.cuerpo} pantalla-cuerpo`} data-panel={abierta ? true : undefined}>
        <div className={`${s.zona} pantalla-scroll`}>
          {deudas.length === 0 ? (
            <div className="card">
              <EmptyState
                message="No tienes deudas registradas. Añade la primera para llevar el control de lo que debes."
                actionLabel="Añadir tu primera deuda"
                onAction={() => setNueva(true)}
              />
            </div>
          ) : (
            <>
              <StatGrid>
                <StatCard
                  label="Deuda pendiente"
                  value={formatEur(Number(resumen.data?.totalPendiente ?? 0))}
                  color={colorCifra('deuda', resumen.data?.totalPendiente)}
                  hint={`${vivas.length} ${vivas.length === 1 ? 'deuda' : 'deudas'}${saldadas ? ` y ${saldadas} ${saldadas === 1 ? 'saldada' : 'saldadas'}` : ''}`}
                />
                <StatCard label="Total pagado" value={formatEur(pagado)} color={colorCifra('pagado', pagado)} hint={total > 0 ? `${textoAvance((pagado / total) * 100)} del total` : undefined} />
                <StatCard label="Total con intereses" value={formatEur(total)} hint={`${formatEur(total - sumar(deudas, (d) => Number(d.importe)))} de intereses`} />
                <StatCard
                  label="Gasto mensual estimado"
                  value={formatEur(Number(resumen.data?.gastoMensualEstimado ?? 0))}
                  hint={vivas.length > 0 ? `${vivas.filter((d) => d.alMes > 0).length} de ${vivas.length} ${vivas.length === 1 ? 'tiene' : 'tienen'} cuota` : undefined}
                />
              </StatGrid>
              <GraficoDeudas deudas={deudas} onAbrir={ver} />
              <TablaDeudas deudas={deudas} abierta={abierta?.id} onAbrir={ver} onPagar={setPagando} onNueva={() => setNueva(true)} />
            </>
          )}
        </div>
        {vista && abierta && (
          <div ref={panel} className={lado.panel}>
            {vista.editar ? (
              <DeudaModal
                key={clave}
                enPanel
                deuda={abierta}
                onSucio={onSucio}
                onVolver={() => void ir({ id: abierta.id })}
                onGuardado={() => void ir({ id: abierta.id }, true)}
                onClose={() => void ir(null)}
              />
            ) : (
              <PanelDeuda
                key={clave}
                deuda={abierta}
                onPagar={() => setPagando(abierta)}
                onEditar={() => void ir({ id: abierta.id, editar: true })}
                onClose={() => void ir(null)}
              />
            )}
          </div>
        )}
      </div>
      <PagarDeudaModal deuda={pagando} onClose={() => setPagando(null)} />
      {nueva && <DeudaModal deuda={null} onClose={() => setNueva(false)} />}
    </>
  )
}
