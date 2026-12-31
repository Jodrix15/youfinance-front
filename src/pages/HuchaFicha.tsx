import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AsignarModal from '@/components/huchas/AsignarModal'
import Dibujo, { dibujoDe } from '@/components/huchas/Dibujo'
import EditarHuchaModal from '@/components/huchas/EditarHuchaModal'
import { Barra, Cifra, Estado } from '@/components/huchas/FilaHucha'
import GraficoAportaciones from '@/components/huchas/GraficoAportaciones'
import { conSigno, cuando, detalleApunte, historia, mesTexto, porMeses, tituloApunte } from '@/components/huchas/comun'
import Desplegable, { Menu, type OpcionMenu } from '@/components/inversiones/Desplegable'
import { ICONO } from '@/components/inversiones/iconos'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { fechaCorta } from '@/components/patrimonio/comun'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import PanelLateral from '@/components/ui/PanelLateral'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import {
  useActividadHucha,
  useArchivarHucha,
  useBorrarHucha,
  useBorrarMovimientoHucha,
  useHuchas,
  useRecuperarHucha,
} from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { ActividadHucha, ApunteHucha, Hucha } from '@/types/api'
import panel from '@/components/inversiones/Cartera.module.css'
import s from '@/components/huchas/Huchas.module.css'

type Ventana = 'editar' | 'asignar'
type Grafico = 'evolucion' | 'aportaciones'

const GRAFICOS: OpcionMenu<Grafico>[] = [
  { value: 'evolucion', label: 'Evolución', detalle: 'Lo que llevas y lo que falta', icono: ICONO.linea },
  { value: 'aportaciones', label: 'Aportaciones', detalle: 'Lo que apartas cada mes', icono: ICONO.filas },
]
const POR_PAGINA = 50
const claveDe = (a: ApunteHucha) => (a.movimientoId != null ? `m${a.movimientoId}` : `t${a.transaccionId}`)

/** Página de una hucha: cómo va, su gráfico y todo lo que ha entrado y salido. */
export default function HuchaFicha() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data, isLoading, isError, error } = useHuchas()
  const borrar = useBorrarHucha()
  // Al eliminarla, su ficha sigue abierta un momento: que no pida lo que ya no existe.
  const actividad = useActividadHucha(id, borrar.isIdle || borrar.isError)
  const [ventana, setVentana] = useState<Ventana | null>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const confirm = useConfirm()
  const archivar = useArchivarHucha()
  const recuperar = useRecuperarHucha()
  const cajaPanel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (elegido) cajaPanel.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
  }, [elegido])

  if (isLoading) return <Skeleton height={420} radius="var(--r-lg)" />
  if (isError || !data) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  const h = data.huchas.find((x) => x.id === id)
  if (!h) return <p style={{ color: 'var(--tx2)' }}>No existe esa hucha. <Link to="/huchas">Volver a Huchas</Link></p>
  const cuenta = data.cuentas.find((c) => c.id === h.cuentaId)
  const apunte = actividad.data?.apuntes.find((a) => claveDe(a) === elegido)
  const queda = Number(h.disponible)

  async function archivarla(x: Hucha) {
    const ok = await confirm({
      title: 'Archivar hucha',
      message: (
        <>
          ¿Archivar <strong>{x.nombre}</strong>? {!x.todaLaCuenta && queda !== 0 && <>Sus {formatEur(queda)} vuelven a lo libre de {x.cuentaNombre}. </>}
          Conserva la actividad y puedes recuperarla, pero vuelve sin ese dinero.
        </>
      ),
      confirmText: 'Archivar',
    })
    if (!ok) return
    try {
      await archivar.mutateAsync(x.id)
      notifyOk('Hucha archivada')
      navigate('/huchas')
    } catch (e) {
      notifyError(e)
    }
  }

  async function eliminarla(x: Hucha) {
    const ok = await confirm({
      title: 'Eliminar hucha',
      message: <>¿Eliminar <strong>{x.nombre}</strong> y su actividad? El saldo de {x.cuentaNombre} no cambia y los gastos que pagaste con ella se quedan. No se puede deshacer.</>,
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await borrar.mutateAsync(x.id)
      notifyOk('Hucha eliminada')
      navigate('/huchas', { replace: true })
    } catch (e) {
      notifyError(e)
    }
  }

  return (
    <div className="pantalla-fija">
      <div className={s.cabeceraFicha}>
        <h1><Link to="/huchas">Huchas</Link> <span>/ {h.nombre}</span></h1>
        <div className={s.botones}>
          <Desplegable boton="Gestionar">
            {(cerrar) => (
              <div className={s.menu}>
                <button type="button" onClick={() => { cerrar(); setVentana('editar') }}>Editar</button>
                {h.archivadaEl ? (
                  <button type="button" onClick={() => { cerrar(); recuperar.mutate(h.id, { onSuccess: () => notifyOk('Hucha recuperada'), onError: (e) => notifyError(e) }) }}>Recuperar</button>
                ) : (
                  <button type="button" onClick={() => { cerrar(); void archivarla(h) }}>Archivar</button>
                )}
                <button type="button" className={s.peligro} onClick={() => { cerrar(); void eliminarla(h) }}>Eliminar</button>
              </div>
            )}
          </Desplegable>
          {!h.todaLaCuenta && !h.archivadaEl && <button type="button" className={s.btn} onClick={() => setVentana('asignar')}>Asignar dinero</button>}
        </div>
      </div>

      <div className={`${panel.cuerpo} pantalla-cuerpo`} data-panel={apunte ? true : undefined}>
        <div className={`${panel.zona} pantalla-scroll`}>
          <section className={s.portada} style={{ background: dibujoDe(h.imagen).fondo }} aria-label={h.nombre}>
            <Dibujo imagen={h.imagen} grande />
            <div className={`card ${s.portadaDatos}`}>
              <span className={s.que}>
                <span className={s.quien}><b>{h.nombre}</b></span>
                <span className={s.como}>
                  {h.archivadaEl ? <small>Archivada el {fechaCorta(h.archivadaEl)}</small> : <><Estado de={h} /><small>{cuando(h)}</small></>}
                </span>
              </span>
              <Cifra de={h} />
              <Barra de={h} />
            </div>
          </section>

          <StatGrid>
            <StatCard label="Total guardado" value={formatEur(Number(h.guardado))} />
            <StatCard label="Total gastado" value={formatEur(Number(h.gastado))} />
            <StatCard label="Disponible" value={formatEur(queda)} color={queda < 0 ? 'var(--down)' : undefined} />
            <StatCard label="Te falta" value={h.falta == null ? '—' : formatEur(Number(h.falta))} hint={h.meta == null ? 'Sin meta' : undefined} />
          </StatGrid>

          {actividad.isError && <p style={{ color: 'var(--down)' }}>{apiErrorMessage(actividad.error)}</p>}
          {actividad.isLoading && <Skeleton height={300} radius="var(--r-lg)" />}
          {actividad.data && <Graficos hucha={h} actividad={actividad.data} />}

          <div className={s.columnas}>
            {actividad.data && <Actividad apuntes={actividad.data.apuntes} elegido={elegido} onElegir={setElegido} />}
            <aside className={s.lado}>
              <section className="card" aria-label="Dónde está">
                <h2>Dónde está</h2>
                <div className={s.linea}><Link to={`/cuentas/c-${h.cuentaId}`}>{h.cuentaNombre}</Link><b>{formatEur(queda)}</b></div>
                {cuenta && <div className={s.linea}><span>Libre en la cuenta</span><b>{formatEur(Number(cuenta.libre))}</b></div>}
                {h.todaLaCuenta && !h.archivadaEl && <p className={s.nota}>Usa todo el saldo de la cuenta: sube y baja con ella.</p>}
              </section>
              <section className="card" aria-label="Detalles">
                <h2>Detalles <button type="button" className={s.enlace} onClick={() => setVentana('editar')}>Editar</button></h2>
                <div className={s.linea}><span>Meta</span><b>{h.meta == null ? 'Sin meta' : formatEur(Number(h.meta))}</b></div>
                <div className={s.linea}><span>Fecha</span><b>{h.fechaMeta ? mesTexto(h.fechaMeta) : 'Sin fecha'}</b></div>
                <div className={s.linea}><span>Piensas apartar</span><b>{h.aportacionMes ? `${formatEur(Number(h.aportacionMes))} al mes` : '—'}</b></div>
                {h.haceFaltaMes != null && <div className={s.linea}><span>Hace falta</span><b>{formatEur(Number(h.haceFaltaMes))} al mes</b></div>}
                <div className={s.linea}><span>Al gastar</span><b>{h.bajaAlGastar ? 'Baja el avance' : 'No baja el avance'}</b></div>
              </section>
            </aside>
          </div>
        </div>
        {apunte && (
          <div className={panel.panel} ref={cajaPanel}>
            <Detalle apunte={apunte} hucha={h} onClose={() => setElegido(null)} />
          </div>
        )}
      </div>

      {ventana === 'editar' && <EditarHuchaModal hucha={h} onClose={() => setVentana(null)} />}
      {ventana === 'asignar' && <AsignarModal resumen={data} huchaId={h.id} onClose={() => setVentana(null)} />}
    </div>
  )
}

function Graficos({ hucha: h, actividad }: { hucha: Hucha; actividad: ActividadHucha }) {
  const [grafico, setGrafico] = useState<Grafico>('evolucion')
  const { fechas, avance, previsto } = historia(h, Number(actividad.saldoInicial), actividad.apuntes)
  return (
    <section className={`card ${s.grafico}`} aria-label="Gráfico">
      <div className={panel.elegir}><Menu opciones={GRAFICOS} valor={grafico} onChange={setGrafico} ariaLabel="Gráfico" /></div>
      <div className={s.lienzo}>
        {grafico === 'evolucion' ? (
          <GraficoEvolucion
            fechas={fechas}
            series={[
              { nombre: h.bajaAlGastar ? 'Disponible' : 'Guardado', valores: avance, color: '#1d9e75', area: true },
              ...(h.meta != null ? [{ nombre: 'Meta', valores: fechas.map(() => Number(h.meta)), color: '#8957e5' }] : []),
              ...(previsto.some((v) => v != null)
                ? [{ nombre: `Si apartas ${formatEur(Number(h.aportacionMes))} al mes`, valores: previsto, color: '#8b949e', discontinua: true }]
                : []),
            ]}
          />
        ) : (
          <GraficoAportaciones meses={porMeses(h, actividad.apuntes)} />
        )}
      </div>
    </section>
  )
}

function Actividad({ apuntes, elegido, onElegir }: { apuntes: ApunteHucha[]; elegido: string | null; onElegir: (clave: string) => void }) {
  const [pagina, setPagina] = useState(0)
  const paginas = Math.ceil(apuntes.length / POR_PAGINA)
  const p = Math.min(pagina, Math.max(0, paginas - 1))
  const filas = apuntes.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA)
  return (
    <section className={`card ${s.objetivos}`} aria-label="Actividad">
      <div className={s.tituloLista}><h2>Actividad</h2></div>
      {apuntes.length === 0 && <p className={s.vacio}>Todavía no hay movimientos.</p>}
      {filas.map((a, i) => (
        <Fragment key={claveDe(a)}>
          {filas[i - 1]?.fecha !== a.fecha && (
            <div className={s.dia}>
              <span>{fechaCorta(a.fecha)}</span>
              <span>{conSigno(Math.round(apuntes.filter((x) => x.fecha === a.fecha).reduce((n, x) => n + Number(x.importe), 0) * 100) / 100)}</span>
            </div>
          )}
          <button type="button" className={s.apunte} aria-pressed={elegido === claveDe(a)} onClick={() => onElegir(claveDe(a))}>
            <span>{tituloApunte(a)}</span>
            <small>{detalleApunte(a)}</small>
            <b data-entra={Number(a.importe) > 0 || undefined}>{conSigno(Number(a.importe))}</b>
            <i aria-hidden="true">›</i>
          </button>
        </Fragment>
      ))}
      {paginas > 1 && (
        <div className={s.paginas}>
          <button type="button" className={s.suave} disabled={p === 0} onClick={() => setPagina(p - 1)}>Anterior</button>
          <span>{p + 1} de {paginas}</span>
          <button type="button" className={s.suave} disabled={p === paginas - 1} onClick={() => setPagina(p + 1)}>Siguiente</button>
        </div>
      )}
    </section>
  )
}

function Detalle({ apunte: a, hucha: h, onClose }: { apunte: ApunteHucha; hucha: Hucha; onClose: () => void }) {
  const borrar = useBorrarMovimientoHucha()
  const confirm = useConfirm()
  const importe = Number(a.importe)
  const propio = a.movimientoId != null

  async function eliminar() {
    const ok = await confirm({
      title: 'Eliminar movimiento',
      message: importe > 0
        ? <>¿Eliminarlo? {formatEur(importe)} salen de la hucha y vuelven a {a.otraHucha ?? 'lo libre'}. El saldo de la cuenta no cambia.</>
        : <>¿Eliminarlo? {formatEur(-importe)} vuelven a la hucha desde {a.otraHucha ?? 'lo libre'}. El saldo de la cuenta no cambia.</>,
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await borrar.mutateAsync(a.movimientoId!)
      notifyOk('Movimiento eliminado')
      onClose()
    } catch (e) {
      notifyError(e)
    }
  }
  const dato = (nombre: string, valor: string) => <div className={panel.dato}><span>{nombre}</span><b>{valor}</b></div>
  const buscar = new URLSearchParams({ cuenta: String(h.cuentaId), ...(a.descripcion ? { q: a.descripcion } : {}) })
  return (
    <PanelLateral
      open
      onClose={onClose}
      title="Detalle del movimiento"
      footer={propio && !h.archivadaEl
        ? <button type="button" className={`btn-ghost btn-ghost-danger ${panel.izquierda}`} disabled={borrar.isPending} onClick={eliminar}>Eliminar</button>
        : undefined}
    >
      <div className={panel.centro}>
        <b>{tituloApunte(a)}</b>
        <small>{fechaCorta(a.fecha)} · {h.cuentaNombre}</small>
        <div className={panel.grande}>{conSigno(importe)}</div>
      </div>
      {propio ? (
        <>
          {dato('Sentido', importe > 0 ? 'Entra en la hucha' : 'Sale de la hucha')}
          {dato(importe > 0 ? 'Desde' : 'A', a.otraHucha ?? 'Lo libre de la cuenta')}
          {a.origen === 'IMPORTADO' && dato('Origen', 'CSV del banco')}
          {dato('En el presupuesto', a.enPresupuesto ? 'Sí' : 'No')}
          <p className={s.nota}>No es un gasto ni un ingreso: no cuenta en tus categorías ni cambia tu patrimonio.</p>
        </>
      ) : (
        <>
          {dato('Categoría', a.categoria ?? 'Transferencia')}
          <p className={s.nota}>
            Es un movimiento de la cuenta. Se cambia en <Link to={`/movimientos?${buscar}`}>Movimientos</Link>.
          </p>
        </>
      )}
    </PanelLateral>
  )
}
