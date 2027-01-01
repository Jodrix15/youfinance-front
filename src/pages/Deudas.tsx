import { useEffect, useMemo, useRef, useState } from 'react'
import DeudaModal from '@/components/deudas/DeudaModal'
import GraficoDeudas from '@/components/deudas/GraficoDeudas'
import PagarDeudaModal from '@/components/deudas/PagarDeudaModal'
import PanelDeuda from '@/components/deudas/PanelDeuda'
import TablaDeudas from '@/components/deudas/TablaDeudas'
import { preparar, sumar, textoAvance } from '@/components/deudas/comun'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { useDeudas, useResumenDeuda } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import type { DeudaResponse } from '@/types/api'
import lado from '@/components/inversiones/Cartera.module.css'
import s from '@/components/deudas/Deudas.module.css'

/** Lo que se debe: resumen, gráfico y tabla. Cada deuda se ve y se edita en el panel de al lado. */
export default function Deudas() {
  const confirm = useConfirm()
  const { data, isLoading, error } = useDeudas()
  const resumen = useResumenDeuda()
  const [vista, setVista] = useState<{ id: number; editar?: boolean } | null>(null)
  const [nueva, setNueva] = useState(false)
  // Deuda que se está pagando desde una cuenta (null = ventana cerrada).
  const [pagando, setPagando] = useState<DeudaResponse | null>(null)
  // Hay algo escrito sin guardar en el panel.
  const sucio = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const abridor = useRef<HTMLElement | null>(null)

  const deudas = useMemo(() => preparar(data ?? []), [data])

  // Al cambiar lo que enseña el panel, el foco entra en él.
  const clave = vista && `${vista.id}-${vista.editar ? 'editar' : 'ver'}`
  useEffect(() => {
    if (!clave) return
    const campo = panel.current?.querySelector<HTMLElement>('form input')
    ;(campo ?? panel.current?.querySelector<HTMLElement>('[role="dialog"]'))?.focus({ preventScroll: true })
  }, [clave])

  async function ir(v: typeof vista, guardado = false) {
    if (sucio.current && !guardado && !(await confirm({
      title: 'Cambios sin guardar',
      message: '¿Salir sin guardar lo que has escrito?',
      confirmText: 'Salir sin guardar',
      cancelText: 'Seguir editando',
    }))) return
    sucio.current = false
    if (!vista) abridor.current = document.activeElement as HTMLElement | null
    setVista(v)
    if (!v) abridor.current?.focus?.({ preventScroll: true })
  }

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
    <div className="pantalla-fija">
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
                  hint={`${vivas.length} ${vivas.length === 1 ? 'deuda' : 'deudas'}${saldadas ? ` y ${saldadas} ${saldadas === 1 ? 'saldada' : 'saldadas'}` : ''}`}
                />
                <StatCard label="Total pagado" value={formatEur(pagado)} hint={total > 0 ? `${textoAvance((pagado / total) * 100)} del total` : undefined} />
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
                onSucio={() => { sucio.current = true }}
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
    </div>
  )
}
