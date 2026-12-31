import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PagarDeudaModal from '@/components/deudas/PagarDeudaModal'
import HuchasDeCuenta from '@/components/huchas/HuchasDeCuenta'
import PanelHucha from '@/components/huchas/PanelHucha'
import { nombreActivo } from '@/components/inversiones/common'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import CorregirMesesModal from '@/components/patrimonio/CorregirMesesModal'
import EditarModal from '@/components/patrimonio/EditarModal'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import {
  RANGOS,
  cambio,
  detalleElemento,
  fechaCorta,
  hace,
  nombreElemento,
  ordenarGrupos,
} from '@/components/patrimonio/comun'
import { ProgressBar } from '@/components/ui/ProgressBar'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import {
  useCambiosDeuda,
  useDeudas,
  useHuchas,
  useInversiones,
  useMovimientosDeHuchas,
  useMovimientosPaginados,
  usePatrimonio,
  usePatrimonioEvolucion,
  useReabrirCuenta,
} from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur, formatPct } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { DeudaResponse, ElementoPatrimonio, RangoPatrimonio } from '@/types/api'
import panel from '@/components/inversiones/Cartera.module.css'
import s from './Cuentas.module.css'

const ULTIMOS = 10

/** Ficha de una cuenta, una deuda o las posiciones sin cuenta. */
export default function CuentaFicha() {
  const { id = '' } = useParams()
  // Los enlaces antiguos llevan solo el número de la cuenta.
  const clave = /^\d+$/.test(id) ? `c-${id}` : id
  const navigate = useNavigate()
  const { data, isLoading, isError, error } = usePatrimonio()
  const reabrir = useReabrirCuenta()
  const [editar, setEditar] = useState(false)
  /** La hucha que enseña el panel y, si se ha pulsado uno, su movimiento. */
  const [vista, setVista] = useState<{ hucha: number; apunte?: string } | null>(null)
  const { data: enHuchas } = useHuchas()
  const elemento = data?.elementos.find((e) => e.clave === clave)

  if (isLoading) return <Skeleton height={420} radius="var(--r-lg)" />
  if (isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!data || !elemento)
    return <p style={{ color: 'var(--tx2)' }}>No existe esa cuenta. <Link to="/cuentas">Volver a Cuentas</Link></p>

  const hucha = enHuchas?.huchas.find((h) => h.id === vista?.hucha && h.cuentaId === elemento.id)
  const grupos = ordenarGrupos(data.grupos)
  const color = grupos.find((g) => g.clave === elemento.grupo)?.color ?? '#2f81f7'

  async function abrirOtraVez() {
    try {
      await reabrir.mutateAsync(elemento?.id as number)
      notifyOk('Cuenta reabierta')
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <div className="pantalla-fija">
      <div className={s.cabecera}>
        <h1 className={s.titulo}><Link to="/cuentas">Cuentas</Link> <span>/ {nombreElemento(elemento)}</span></h1>
        {elemento.cerradaEl && (
          <button type="button" className={s.suave} onClick={abrirOtraVez} disabled={reabrir.isPending}>Reabrir</button>
        )}
        {elemento.id != null && <button type="button" className={s.suave} onClick={() => setEditar(true)}>Editar</button>}
      </div>
      <div className={`${panel.cuerpo} pantalla-cuerpo`} data-panel={hucha ? true : undefined}>
      <div className={`${panel.zona} pantalla-scroll`}>
        <Valor elemento={elemento} color={color} />
        {elemento.clase === 'CORRIENTE' && elemento.id != null && (
          <HuchasDeCuenta cuentaId={elemento.id} elegida={hucha?.id} onElegir={(id) => setVista({ hucha: id })} />
        )}
        <div className={s.columnas} data-panel={hucha ? true : undefined}>
          <div>
            {elemento.clase === 'INVERSION' && <Posiciones elemento={elemento} />}
            {elemento.clase === 'DEUDA' ? <Pagos id={elemento.id as number} /> : elemento.id != null && (
              <Movimientos
                id={elemento.id}
                conHuchas={elemento.clase === 'CORRIENTE'}
                onHucha={(h, apunte) => setVista({ hucha: h, apunte })}
              />
            )}
          </div>
          {!hucha && <Datos elemento={elemento} />}
        </div>
      </div>
      {hucha && (
        <PanelHucha key={`${hucha.id}${vista?.apunte ?? ''}`} resumen={enHuchas!} hucha={hucha} apunte={vista?.apunte} onClose={() => setVista(null)} />
      )}
      </div>
      {editar && (
        <EditarModal elemento={elemento} grupos={grupos} onClose={() => setEditar(false)} onEliminada={() => navigate('/cuentas')} />
      )}
    </div>
  )
}

function Valor({ elemento, color }: { elemento: ElementoPatrimonio; color: string }) {
  const [rango, setRango] = useState<RangoPatrimonio>('M6')
  const [meses, setMeses] = useState(false)
  const { data: ev } = usePatrimonioEvolucion(rango, 'AUTO', [elemento.clave])
  const deuda = elemento.clase === 'DEUDA'
  const valores = ev?.elementos.find((x) => x.clave === elemento.clave)?.valores
  const nombre = deuda ? 'Por pagar' : elemento.clase === 'INVERSION' ? 'Valor' : 'Saldo'
  const frase = RANGOS.find((r) => r.value === rango)?.frase ?? ''
  return (
    <section className={`card ${s.patrimonio}`} aria-label={nombre}>
      <div className={s.patrimonioArriba}>
        <div>
          <small>{nombre}</small>
          <div className={s.neto}>
            <b>{formatEur(Number(elemento.valor))}</b>
            <CambioTexto cambio={cambio(ev, valores, frase)} deuda={deuda} completo />
          </div>
        </div>
        <div className={s.menus}>
          <Select value={rango} options={RANGOS} onChange={setRango} ariaLabel="Periodo" />
        </div>
      </div>
      {ev && valores ? (
        <div className={s.grafico}>
          <GraficoEvolucion fechas={ev.fechas} series={[{ nombre, valores, color, area: true }]} />
        </div>
      ) : (
        <Skeleton height={250} />
      )}
      {!!ev?.faltan.length && (
        <p className={s.aviso}>
          {ev.completoDesde ? `No se sabe cuánto había antes del ${fechaCorta(ev.completoDesde)}. ` : 'No se sabe cuánto había. '}
          {deuda ? 'Los pagos antiguos se guardaron sin su fecha.' : (
            <button type="button" className={s.enlace} onClick={() => setMeses(true)}>Poner los meses pasados</button>
          )}
        </p>
      )}
      {meses && <CorregirMesesModal clave={elemento.clave} nombre={nombreElemento(elemento)} onClose={() => setMeses(false)} />}
    </section>
  )
}

function Posiciones({ elemento }: { elemento: ElementoPatrimonio }) {
  const { data } = useInversiones()
  const suyas = (data ?? []).filter((i) => i.cuentaId === elemento.id)
  return (
    <section className={`card ${s.grupo}`} aria-label="Posiciones">
      <div className={s.bloque}>
        <h3>Posiciones</h3>
        {!elemento.cerradaEl && (
          <Link to={elemento.id == null ? '/inversiones' : `/inversiones?cuenta=${elemento.id}`}>Gestionar en Inversiones</Link>
        )}
      </div>
      {data && suyas.length === 0 && <p className={s.vacio}>Sin posiciones.</p>}
      {suyas.map((i) => (
        <div key={i.id} className={s.apunte}>
          <span>{nombreActivo(i)}<small>{i.categoriaNombre}</small></span>
          <span className={s.valor}>
            <b>{formatEur(Number(i.capitalTotal))}</b>
            <small className={Number(i.plusvalia) >= 0 ? s.sube : s.baja}>
              {Number(i.plusvalia) > 0 && '+'}{formatEur(Number(i.plusvalia))} ({formatPct(Number(i.porcentajePlusvalia))})
            </small>
          </span>
        </div>
      ))}
    </section>
  )
}

function Movimientos({ id, conHuchas, onHucha }: { id: number; conHuchas: boolean; onHucha: (hucha: number, apunte: string) => void }) {
  const { data, isError, error } = useMovimientosPaginados({ page: 0, size: ULTIMOS, sort: 'fechaTransaccion,desc', cuentaId: [id] })
  const { data: deHuchas } = useMovimientosDeHuchas(id, conHuchas)
  // Los de huchas no cambian el saldo: van en gris y no están en Movimientos.
  const filas = [
    ...(data?.contenido ?? []).map((m) => ({ fecha: m.fechaTransaccion ?? '', m, h: null })),
    ...(deHuchas ?? []).map((h) => ({ fecha: h.fecha, m: null, h })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, ULTIMOS)
  return (
    <section className={`card ${s.grupo}`} aria-label="Últimos movimientos">
      <div className={s.bloque}>
        <h3>Últimos movimientos</h3>
        <Link to={`/movimientos?cuenta=${id}`}>Ver y editar todos{data && ` (${data.totalElementos})`}</Link>
      </div>
      {isError && <p className={s.vacio}>{apiErrorMessage(error)}</p>}
      {data && filas.length === 0 && <p className={s.vacio}>Todavía no hay movimientos.</p>}
      {data && filas.map(({ m, h }) => {
        if (!m) {
          const entraEnHucha = Number(h.importe) > 0
          const texto = `${entraEnHucha ? 'A' : 'De'} la hucha ${h.huchaNombre}`
          return (
            <button key={`h${h.id}`} type="button" className={s.apunte} onClick={() => onHucha(h.huchaId, `m${h.id}`)}>
              <span>{h.descripcion || texto}<small>{[fechaCorta(h.fecha), h.descripcion && texto, h.desde && `desde ${h.desde}`, 'no cambia el saldo'].filter(Boolean).join(' · ')}</small></span>
              <b className={s.neutro}>{formatEur(Math.abs(Number(h.importe)))}</b>
            </button>
          )
        }
        const transferencia = m.tipoMovimiento === 'TRANSFERENCIA'
        const entra = Number(m.importe) > 0
        const que = transferencia
          ? `${entra ? 'Desde' : 'A'} ${m.cuentaContrapartidaNombre ?? 'otra cuenta'}`
          : (m.categoriaNombre ?? '')
        return (
          <div key={m.id} className={s.apunte}>
            <span>{m.descripcion || que}<small>{[m.fechaTransaccion && fechaCorta(m.fechaTransaccion), m.descripcion && que, m.huchaNombre && `con ${m.huchaNombre}`].filter(Boolean).join(' · ')}</small></span>
            <b className={entra ? s.sube : undefined}>{entra && '+'}{formatEur(Number(m.importe))}</b>
          </div>
        )
      })}
    </section>
  )
}

function Pagos({ id }: { id: number }) {
  const { data: cambios, isError, error } = useCambiosDeuda(id)
  const { data: deudas } = useDeudas()
  const [pagando, setPagando] = useState<DeudaResponse | null>(null)
  const deuda = deudas?.find((d) => d.id === id)
  return (
    <section className={`card ${s.grupo}`} aria-label="Pagos">
      <div className={s.bloque}>
        <h3>Pagos</h3>
        {deuda && Number(deuda.cantidadPendiente) > 0 && (
          <button type="button" className={s.suave} onClick={() => setPagando(deuda)}>Pagar</button>
        )}
      </div>
      {isError && <p className={s.vacio}>{apiErrorMessage(error)}</p>}
      {cambios?.length === 0 && (
        <p className={s.vacio}>
          Aún no hay pagos con fecha.
          {Number(deuda?.cantidadPagada) > 0 && ` Lo ya pagado (${formatEur(Number(deuda?.cantidadPagada))}) se apuntó sin ella.`}
        </p>
      )}
      {cambios?.map((c) => (
        <div key={c.id} className={s.apunte}>
          <span>
            {c.tipo === 'PAGO' ? 'Pago' : 'Corrección a mano'}
            <small>{[fechaCorta(c.fecha), c.cuentaNombre && `desde ${c.cuentaNombre}`].filter(Boolean).join(' · ')}</small>
          </span>
          <b className={Number(c.importe) < 0 ? s.sube : s.baja}>{Number(c.importe) > 0 && '+'}{formatEur(Number(c.importe))}</b>
        </div>
      ))}
      <PagarDeudaModal deuda={pagando} onClose={() => setPagando(null)} />
    </section>
  )
}

function Datos({ elemento: e }: { elemento: ElementoPatrimonio }) {
  const { data: deudas } = useDeudas()
  const { data: inversiones } = useInversiones()
  const deuda = e.clase === 'DEUDA' ? deudas?.find((d) => d.id === e.id) : undefined
  const linea = (nombre: string, valor: string) => (
    <div className={s.linea}><span>{nombre}</span><b>{valor}</b></div>
  )
  const suyas = (inversiones ?? []).filter((i) => i.cuentaId === e.id)
  const suma = (f: (i: (typeof suyas)[number]) => number) => suyas.reduce((t, i) => t + Number(f(i)), 0)
  const enPosiciones = suma((i) => i.capitalTotal)
  const plusvalia = suma((i) => i.plusvalia)
  return (
    <aside className={`card ${s.resumen}`} aria-label="Datos">
      <h2>Datos</h2>
      {linea('Tipo', detalleElemento(e))}
      {linea(e.clase === 'INVERSION' ? 'Valor actualizado' : 'Último movimiento', hace(e.actualizado))}
      {e.clase === 'INVERSION' && inversiones && (
        <>
          <hr />
          {linea('En posiciones', formatEur(enPosiciones))}
          {e.id != null && linea('En efectivo', formatEur(Number(e.valor) - enPosiciones))}
          {linea('Plusvalía', formatEur(plusvalia))}
        </>
      )}
      {deuda && (
        <>
          <hr />
          <ProgressBar value={Number(deuda.importeTotal) > 0 ? (Number(deuda.cantidadPagada) / Number(deuda.importeTotal)) * 100 : 0} />
          {linea('Pagado', formatEur(Number(deuda.cantidadPagada)))}
          {linea('Total', formatEur(Number(deuda.importeTotal)))}
          {Number(deuda.cuota) > 0 && linea('Cuota', `${formatEur(Number(deuda.cuota))} al ${deuda.frecuencia === 'ANUAL' ? 'año' : 'mes'}`)}
          {deuda.fechaVencimiento && linea('Vence', fechaCorta(deuda.fechaVencimiento))}
        </>
      )}
      {(e.excluida || e.oculta || e.cerradaEl) && <hr />}
      {e.cerradaEl && linea('Cerrada', fechaCorta(e.cerradaEl))}
      {e.excluida && <p className={s.nota}>No cuenta en el patrimonio.</p>}
      {e.oculta && <p className={s.nota}>Oculta en la lista.</p>}
    </aside>
  )
}
