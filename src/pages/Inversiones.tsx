import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import CuentaInversionModal from '@/components/inversiones/CuentaInversionModal'
import Desplegable from '@/components/inversiones/Desplegable'
import Graficos from '@/components/inversiones/Graficos'
import PanelInversiones, { type Vista } from '@/components/inversiones/PanelInversiones'
import TablaPosiciones from '@/components/inversiones/TablaPosiciones'
import { cuentasDe, faltaCantidad, filasDe, ID_SIN_CUENTA, totales } from '@/components/inversiones/cartera'
import { nombreActivo } from '@/components/inversiones/common'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { useCuentas, useCuentasInversion, useInversiones, usePreciosAutomaticos, useVariacionesInversion } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { formatEur, formatPct } from '@/lib/format'
import type { MotivoSinPrecio, RangoPatrimonio } from '@/types/api'
import Cabecera from '@/components/layout/Cabecera'
import s from '@/components/inversiones/Cartera.module.css'

const FORMULARIOS: Vista['tipo'][] = ['editar', 'valor', 'datos', 'comprar', 'vender', 'sacar', 'nueva']
const MOTIVO: Record<MotivoSinPrecio, string> = {
  NO_ENCONTRADO: 'no se ha encontrado su ISIN',
  OTRA_DIVISA: 'solo está en otra divisa',
  MUY_DISTINTO: 'el que llega es muy distinto del tuyo: revisa el ISIN',
  NO_DISPONIBLE: 'hoy no se puede consultar',
}
const claveDe = (id: number) => (id === ID_SIN_CUENTA ? 'i-0' : `c-${id}`)

/** Todo lo invertido: resumen, gráficos y posiciones. Se ve y se cambia en el panel de al lado. */
export default function Inversiones() {
  const confirm = useConfirm()
  const inversiones = useInversiones()
  const deInversion = useCuentasInversion()
  const { data: todasLasCuentas } = useCuentas()
  const { data: automaticos } = usePreciosAutomaticos()
  const [periodo, setPeriodo] = useState<RangoPatrimonio>('M3')
  const [fuera, setFuera] = useState<number[]>([])
  const [marcadas, setMarcadas] = useState<number[]>([])
  const [vista, setVista] = useState<Vista | null>(null)
  const [nuevaCuenta, setNuevaCuenta] = useState(false)
  // Hay algo escrito sin guardar en el panel.
  const sucio = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const abridor = useRef<HTMLElement | null>(null)

  const posiciones = useMemo(() => inversiones.data ?? [], [inversiones.data])
  const detalleCuentas = useMemo(() => deInversion.data ?? [], [deInversion.data])
  const cuentas = useMemo(() => cuentasDe(detalleCuentas, posiciones), [detalleCuentas, posiciones])

  // Enlaces de otras pantallas: ?cuenta=3 o ?posicion=7 abren su panel.
  const [params, setParams] = useSearchParams()
  const pedida = params.get('cuenta') ? 'cuenta' : params.get('posicion') ? 'posicion' : null
  useEffect(() => {
    if (!pedida) return
    setVista({ tipo: pedida, id: Number(params.get(pedida)) })
    setParams({}, { replace: true })
  }, [pedida, params, setParams])

  // Al cambiar lo que enseña el panel, el foco entra en él.
  const clave = vista && `${vista.tipo}-${'id' in vista ? vista.id : ''}`
  useEffect(() => {
    if (!clave) return
    const caja = panel.current
    const campo = caja?.querySelector<HTMLElement>('form input')
    ;(campo ?? caja?.querySelector<HTMLElement>('[role="dialog"]'))?.focus({ preventScroll: true })
  }, [clave])

  async function ir(v: Vista | null, guardado = false) {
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

  const visibles = cuentas.filter((c) => !fuera.includes(c.id))
  const filtrado = visibles.length < cuentas.length
  const elegidas = filtrado ? visibles.map((c) => c.id) : []
  const cobrado12m = detalleCuentas.filter((c) => !fuera.includes(c.id)).reduce((a, c) => a + Number(c.rendimientos12m), 0)
  const variaciones = useVariacionesInversion(periodo, elegidas)
  // El panel puede enseñar algo de una cuenta que el filtro deja fuera.
  const variacionesPanel = useVariacionesInversion(periodo, [])

  if (inversiones.isLoading || deInversion.isLoading)
    return (
      <div className={s.carga}>
        {[90, 300, 260].map((alto) => <Skeleton key={alto} height={alto} radius="var(--r-lg)" />)}
      </div>
    )
  const error = inversiones.error ?? deInversion.error
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const filas = filasDe(visibles, posiciones)
  const t = totales(filas)
  const deVerdad = visibles.filter((c) => c.id !== ID_SIN_CUENTA).length
  // Sin filtro entran también las cerradas: en el pasado tenían dinero.
  const claves = filtrado
    ? visibles.map((c) => claveDe(c.id))
    : [...(todasLasCuentas ?? []).filter((c) => c.tipo === 'INVERSION').map((c) => claveDe(c.id)), claveDe(ID_SIN_CUENTA)]
  const vacia = cuentas.length === 0

  return (
    <div className="pantalla-fija">
      <Cabecera>
        {cuentas.length > 1 && (
          <Desplegable boton={filtrado ? `Cuentas (${visibles.length})` : 'Cuentas'} ariaLabel="Filtrar" onAbrir={() => setMarcadas(visibles.map((c) => c.id))}>
            {(cerrar) => (
              <form
                className={s.filtro}
                onSubmit={(e) => {
                  e.preventDefault()
                  setFuera(cuentas.filter((c) => !marcadas.includes(c.id)).map((c) => c.id))
                  cerrar()
                }}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={marcadas.length === cuentas.length}
                    onChange={(e) => setMarcadas(e.target.checked ? cuentas.map((c) => c.id) : [])}
                  />
                  Todas las cuentas
                </label>
                {cuentas.map((c) => (
                  <label key={c.id} className={s.sangrada}>
                    <input
                      type="checkbox"
                      checked={marcadas.includes(c.id)}
                      onChange={(e) => setMarcadas((l) => (e.target.checked ? [...l, c.id] : l.filter((x) => x !== c.id)))}
                    />
                    {c.nombre}
                  </label>
                ))}
                <button type="submit" className={s.boton} disabled={marcadas.length === 0}>Aplicar</button>
              </form>
            )}
          </Desplegable>
        )}
        <button type="button" className={s.boton} onClick={() => void ir({ tipo: 'anadir' })}>+ Añadir</button>
      </Cabecera>

      <div className={`${s.cuerpo} pantalla-cuerpo`} data-panel={vista ? true : undefined}>
        <div className={`${s.zona} pantalla-scroll`}>
          <StatGrid>
            <StatCard
              label="Total invertido"
              value={formatEur(t.valor)}
              hint={`${deVerdad} ${deVerdad === 1 ? 'cuenta' : 'cuentas'} · ${t.posiciones} ${t.posiciones === 1 ? 'posición' : 'posiciones'}`}
            />
            <StatCard label="Capital aportado" value={formatEur(t.aportado)} />
            <StatCard label="Plusvalía total" value={formatEur(t.plusvalia)} color={colorCifra('signo', t.plusvalia)} hint={formatPct(t.pct)} />
            <StatCard label="Rentabilidad media" value={formatPct(t.pct)} color={colorCifra('signo', t.pct)} />
          </StatGrid>
          {vacia ? (
            <div className="card">
              <EmptyState
                message="Aún no tienes inversiones. Crea una cuenta por cada plataforma (un broker, Mintos…) y añade lo que tienes en ella."
                actionLabel="Crear tu primera cuenta"
                onAction={() => setNuevaCuenta(true)}
              />
            </div>
          ) : (
            <>
              <Graficos filas={filas} valor={t.valor} claves={claves} cuentas={elegidas} primerDia={{ plusvalia: t.plusvalia, cobrado12m }} periodo={periodo} onPeriodo={setPeriodo} />
              <TablaPosiciones
                filas={filas}
                cuentas={visibles}
                total={t.valor}
                variaciones={variaciones.data}
                periodo={periodo}
                onPeriodo={setPeriodo}
                faltan={posiciones.filter(faltaCantidad).length}
                abierta={vista && 'id' in vista && vista.tipo !== 'cuenta' && vista.tipo !== 'sacar' ? vista.id : undefined}
                onPosicion={(id) => void ir({ tipo: 'posicion', id })}
                onCuenta={(id) => void ir({ tipo: 'cuenta', id })}
                onCompletar={() => void ir({ tipo: 'faltan' })}
              />
              {automaticos?.activo && (!automaticos.disponible || automaticos.sinPrecio.length > 0) && (
                <p className={s.nota}>
                  {!automaticos.disponible && 'Hoy no han llegado todos los precios. Se volverá a intentar solo. '}
                  {automaticos.sinPrecio.length > 0 && 'Sin precio nuevo: '}
                  {automaticos.sinPrecio.map(({ inversionId, motivo }) => {
                    const p = posiciones.find((x) => x.id === inversionId)
                    return p && `${nombreActivo(p)} (${MOTIVO[motivo]})`
                  }).filter(Boolean).join(', ')}
                </p>
              )}
            </>
          )}
        </div>
        {vista && (
          <div
            ref={panel}
            className={s.panel}
            onInput={() => {
              if (FORMULARIOS.includes(vista.tipo)) sucio.current = true
            }}
            onClick={(e) => {
              // Los desplegables propios no avisan con onInput.
              if (FORMULARIOS.includes(vista.tipo) && (e.target as Element).closest('[role="option"]')) sucio.current = true
            }}
          >
            <PanelInversiones
              key={clave}
              vista={vista}
              posiciones={posiciones}
              cuentas={cuentas}
              detalleCuentas={detalleCuentas}
              total={totales(filasDe(cuentas, posiciones)).valor}
              periodo={periodo}
              variaciones={variacionesPanel.data}
              onIr={(v, guardado) => void ir(v, guardado)}
              onNuevaCuenta={() => setNuevaCuenta(true)}
            />
          </div>
        )}
      </div>
      <CuentaInversionModal open={nuevaCuenta} onClose={() => setNuevaCuenta(false)} />
    </div>
  )
}
