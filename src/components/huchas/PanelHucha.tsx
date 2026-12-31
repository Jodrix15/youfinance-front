import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fechaCorta } from '@/components/patrimonio/comun'
import PanelLateral from '@/components/ui/PanelLateral'
import Skeleton from '@/components/ui/Skeleton'
import { useActividadHucha } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import type { Hucha, ResumenHuchas } from '@/types/api'
import AsignarModal from './AsignarModal'
import DetalleApunte from './DetalleApunte'
import EditarHuchaModal from './EditarHuchaModal'
import { Barra, Estado } from './FilaHucha'
import { claveApunte, conSigno, cuando, detalleApunte, mesTexto, tituloApunte } from './comun'
import { useEliminarHucha } from './useEliminarHucha'
import panel from '@/components/inversiones/Cartera.module.css'
import s from './Huchas.module.css'

/** Cuántos movimientos enseña: el resto está en la página de la hucha. */
const ULTIMOS = 20

interface Props {
  resumen: ResumenHuchas
  hucha: Hucha
  /** Con él se abre directamente ese movimiento (`claveApunte`). */
  apunte?: string
  onClose: () => void
}

/** Una hucha al lado de sus cuentas, sin salir de la página. Con `key` si cambia de hucha o de movimiento. */
export default function PanelHucha({ resumen, hucha: h, apunte, onClose }: Props) {
  const [elegido, setElegido] = useState(apunte ?? null)
  const [ventana, setVentana] = useState<'meter' | 'sacar' | 'editar' | null>(null)
  const { eliminar, existe } = useEliminarHucha(onClose)
  const { data, isError, error } = useActividadHucha(h.id, existe)
  const caja = useRef<HTMLDivElement>(null)
  const cuenta = resumen.cuentas.find((c) => c.id === h.cuentaId)
  const visto = data?.apuntes.find((a) => claveApunte(a) === elegido)

  useEffect(() => {
    caja.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
  }, [visto])

  const dato = (nombre: string, valor: string) => <div className={panel.dato}><span>{nombre}</span><b>{valor}</b></div>
  return (
    <div className={panel.panel} ref={caja}>
      {visto ? (
        <DetalleApunte apunte={visto} hucha={h} onClose={onClose} onBack={() => setElegido(null)} />
      ) : (
        <PanelLateral
          open
          onClose={onClose}
          title="Detalle de la hucha"
          footer={
            <>
              <button type="button" className={`btn-ghost btn-ghost-danger ${panel.izquierda}`} onClick={() => eliminar(h)}>Eliminar</button>
              <button type="button" className="btn-ghost" onClick={() => setVentana('editar')}>Editar</button>
            </>
          }
        >
          <div className={panel.centro}>
            <b>{h.nombre}</b>
            <small>en {h.cuentaNombre}</small>
            <div className={panel.grande}>{formatEur(Number(h.disponible))}</div>
          </div>
          <Barra de={h} />
          <div className={s.enPanel}>
            <span><Estado de={h} /> {cuando(h)}</span>
            <Link to={`/huchas/${h.id}`}>Abrir en Huchas</Link>
          </div>
          {!h.todaLaCuenta && (
            <div className={s.dos}>
              <button type="button" className={s.btn} onClick={() => setVentana('meter')}>Meter</button>
              <button type="button" className={s.suave} onClick={() => setVentana('sacar')}>Sacar</button>
            </div>
          )}
          {h.meta != null && dato('Meta', formatEur(Number(h.meta)))}
          {h.falta != null && dato('Te falta', formatEur(Number(h.falta)))}
          {h.haceFaltaMes != null && dato(`Hace falta hasta ${mesTexto(h.fechaMeta!)}`, `${formatEur(Number(h.haceFaltaMes))} al mes`)}
          {Number(h.gastado) > 0 && dato('Ya has gastado', formatEur(Number(h.gastado)))}
          {cuenta && dato(`Libre en ${cuenta.nombre}`, formatEur(Number(cuenta.libre)))}
          <h3 className={s.tituloPanel}>Movimientos</h3>
          {isError && <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>}
          {!data && !isError && <Skeleton height={120} />}
          {data?.apuntes.length === 0 && <p className={s.nota}>Todavía no hay movimientos.</p>}
          {data?.apuntes.slice(0, ULTIMOS).map((a) => (
            <button key={claveApunte(a)} type="button" className={s.apuntePanel} onClick={() => setElegido(claveApunte(a))}>
              <span>{tituloApunte(a)}<small>{fechaCorta(a.fecha)} · {detalleApunte(a)}</small></span>
              <b data-entra={Number(a.importe) > 0 || undefined}>{conSigno(Number(a.importe))}</b>
            </button>
          ))}
          {data && data.apuntes.length > ULTIMOS && <Link to={`/huchas/${h.id}`}>Ver los {data.apuntes.length} en Huchas</Link>}
        </PanelLateral>
      )}
      {(ventana === 'meter' || ventana === 'sacar') && (
        <AsignarModal resumen={resumen} huchaId={h.id} sacar={ventana === 'sacar'} onClose={() => setVentana(null)} />
      )}
      {ventana === 'editar' && <EditarHuchaModal hucha={h} onClose={() => setVentana(null)} />}
    </div>
  )
}
