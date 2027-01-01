import { useCallback, useRef, useState } from 'react'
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
  usePatrimonio,
  usePatrimonioEvolucion,
  useReabrirCuenta,
} from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { formatEur, formatPct } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { DeudaResponse, ElementoPatrimonio, RangoPatrimonio } from '@/types/api'
import panel from '@/components/inversiones/Cartera.module.css'
import Movimientos from './Movimientos'
import Cabecera from '@/components/layout/Cabecera'
import s from './Cuentas.module.css'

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
  // El detalle de un movimiento sale en el mismo sitio que el de una hucha: uno u otro.
  const [hueco, setHueco] = useState<HTMLElement | null>(null)
  const [conMovimiento, setConMovimiento] = useState(false)
  const alAbrirPanel = useCallback((abierto: boolean) => {
    setConMovimiento(abierto)
    if (abierto) setVista(null)
  }, [])
  const lista = useRef<{ cerrar: () => Promise<boolean> }>(null)
  const elemento = data?.elementos.find((e) => e.clave === clave)

  if (isLoading) return <Skeleton height={420} radius="var(--r-lg)" />
  if (isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!data || !elemento)
    return <p style={{ color: 'var(--tx2)' }}>No existe esa cuenta. <Link to="/cuentas">Volver a Cuentas</Link></p>

  const hucha = enHuchas?.huchas.find((h) => h.id === vista?.hucha && h.cuentaId === elemento.id)
  const grupos = ordenarGrupos(data.grupos)
  const color = grupos.find((g) => g.clave === elemento.grupo)?.color ?? '#2f81f7'

  async function verHucha(v: { hucha: number; apunte?: string }) {
    if (lista.current && !(await lista.current.cerrar())) return
    setVista(v)
  }
  const conPanel = !!hucha || conMovimiento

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
      <Cabecera titulo={<><Link to="/cuentas">Cuentas</Link> <span>/ {nombreElemento(elemento)}</span></>}>
        {elemento.cerradaEl && (
          <button type="button" className={s.suave} onClick={abrirOtraVez} disabled={reabrir.isPending}>Reabrir</button>
        )}
        {elemento.id != null && <button type="button" className={s.suave} onClick={() => setEditar(true)}>Editar</button>}
      </Cabecera>
      <div className={`${panel.cuerpo} pantalla-cuerpo`} data-panel={conPanel || undefined}>
      <div className={`${panel.zona} pantalla-scroll`}>
        <Valor elemento={elemento} color={color} />
        {elemento.clase === 'CORRIENTE' && elemento.id != null && (
          <HuchasDeCuenta cuentaId={elemento.id} elegida={hucha?.id} onElegir={(id) => void verHucha({ hucha: id })} />
        )}
        <div className={s.columnas} data-panel={conPanel || undefined}>
          <div>
            {elemento.clase === 'INVERSION' && <Posiciones elemento={elemento} />}
            {elemento.clase === 'DEUDA' ? <Pagos id={elemento.id as number} /> : elemento.id != null && (
              <Movimientos
                key={elemento.id}
                ficha={{
                  cuentaId: elemento.id,
                  conHuchas: elemento.clase === 'CORRIENTE',
                  cerrada: !!elemento.cerradaEl,
                  hueco,
                  onPanel: alAbrirPanel,
                  onHucha: (h, apunte) => void verHucha({ hucha: h, apunte }),
                  ref: lista,
                }}
              />
            )}
          </div>
          <Datos elemento={elemento} />
        </div>
      </div>
      <div ref={setHueco} style={{ display: 'contents' }} />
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
            <b style={{ color: colorCifra(deuda ? 'deuda' : 'saldo', Number(elemento.valor)) }}>{formatEur(Number(elemento.valor))}</b>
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
            <small style={{ color: colorCifra('signo', Number(i.plusvalia)) }}>
              {Number(i.plusvalia) > 0 && '+'}{formatEur(Number(i.plusvalia))} ({formatPct(Number(i.porcentajePlusvalia))})
            </small>
          </span>
        </div>
      ))}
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
          <b style={{ color: colorCifra('subida', Number(c.importe)) }}>{Number(c.importe) > 0 && '+'}{formatEur(Number(c.importe))}</b>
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
  const linea = (nombre: string, valor: string, color?: string) => (
    <div className={s.linea}><span>{nombre}</span><b style={{ color }}>{valor}</b></div>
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
          {linea('Plusvalía', formatEur(plusvalia), colorCifra('signo', plusvalia))}
        </>
      )}
      {deuda && (
        <>
          <hr />
          <ProgressBar value={Number(deuda.importeTotal) > 0 ? (Number(deuda.cantidadPagada) / Number(deuda.importeTotal)) * 100 : 0} />
          {linea('Pagado', formatEur(Number(deuda.cantidadPagada)), colorCifra('pagado', Number(deuda.cantidadPagada)))}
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
