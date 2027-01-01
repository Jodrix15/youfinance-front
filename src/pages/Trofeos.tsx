import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Desplegable, { Menu } from '@/components/inversiones/Desplegable'
import AvisoTrofeos from '@/components/trofeos/AvisoTrofeos'
import {
  actual, avance, AVISOS_DE_PRUEBA, masCerca, siguiente, todos, useTextos, type AvisoDePrueba, type ConPista,
} from '@/components/trofeos/comun'
import Medalla from '@/components/trofeos/Medalla'
import { PanelRangos, PanelTrofeo } from '@/components/trofeos/PanelTrofeo'
import { ProgressBar } from '@/components/ui/ProgressBar'
import Skeleton from '@/components/ui/Skeleton'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { useTrofeos } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { esEntornoDePruebas } from '@/lib/entorno'
import type { PistaTrofeos } from '@/types/api'
import lado from '@/components/inversiones/Cartera.module.css'
import s from '@/components/trofeos/Trofeos.module.css'

type Vista = 'pista' | 'fecha'

/** Lo abierto va en la dirección: `?trofeo=CODIGO`, `?rangos=1` y `?vista=fecha`. */
export default function Trofeos() {
  const { data, isLoading, error } = useTrofeos()
  const { t, nombre, corto, deTanto, cantidad } = useTextos()
  const [params, setParams] = useSearchParams()
  const [prueba, setPrueba] = useState<AvisoDePrueba | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const abridor = useRef<HTMLElement | null>(null)

  const vista: Vista = params.get('vista') === 'fecha' ? 'fecha' : 'pista'
  const codigo = params.get('trofeo')
  const abierto = codigo ? todos(data?.pistas ?? []).find((x) => x.trofeo.codigo === codigo) : undefined
  const verRangos = params.has('rangos')
  const clave = abierto ? codigo : verRangos ? 'rangos' : null

  useEffect(() => {
    if (clave && data) panel.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
  }, [clave, data])

  function ir(que: { trofeo?: string; rangos?: string } | null, v: Vista = vista) {
    if (!clave) abridor.current = document.activeElement as HTMLElement | null
    setParams({ ...(v === 'fecha' ? { vista: v } : {}), ...que }, { replace: true })
    if (!que) abridor.current?.focus?.({ preventScroll: true })
  }
  const abrir = (c: string) => ir(c === codigo ? null : { trofeo: c })

  if (isLoading)
    return <div className={lado.carga}>{[90, 480].map((alto) => <Skeleton key={alto} height={alto} radius="var(--r-lg)" />)}</div>
  if (error || !data) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const cerca = masCerca(data.pistas)
  // Sin nada empezado, lo más cerca es el siguiente de los primeros pasos.
  const pasos = data.pistas.find((p) => p.codigo === 'PASOS')
  const pendiente = pasos && siguiente(pasos)
  const paso = pasos && pendiente ? { pista: pasos, trofeo: pendiente } : null
  const ahorrando = data.pistas.find((p) => p.codigo === 'MESES_AHORRANDO')
  const meses = ahorrando ? actual(ahorrando) : null
  const cuantos = (e: string) => todos(data.pistas).filter((x) => x.trofeo.estado === e).length
  const riesgo = cuantos('EN_RIESGO')
  const pausa = cuantos('EN_PAUSA')
  const estado = [
    riesgo > 0 && t('trofeos.nEnRiesgo', { count: riesgo }),
    pausa > 0 && t('trofeos.nEnPausa', { count: pausa }),
  ].filter(Boolean).join(', ')

  return (
    <div className="pantalla-fija">
      <div className={s.tarjetas}>
        <StatGrid>
          <StatCard
            label={t('trofeos.conseguidos')}
            value={<>{data.conseguidos} <small>{t('trofeos.deTotal', { n: data.total })}</small></>}
            hint={<ProgressBar value={(data.conseguidos / data.total) * 100} className={s.fina} />}
          />
          <StatCard
            label={t('trofeos.rango')}
            value={<>{data.rango.nombre} <small>{t('trofeos.nivelN', { n: data.rango.nivel })}</small></>}
            hint={<ProgressBar value={data.rango.progreso} className={`${s.fina} ${s.verde}`} />}
            onClick={() => ir(verRangos ? null : { rangos: '1' })}
          />
          <StatCard
            label={t('trofeos.pistas.MESES_AHORRANDO.nombre')}
            value={meses == null ? '—' : <>{meses} <small>{t('trofeos.deTotal', { n: 12 })}</small></>}
            hint={t(meses == null ? 'trofeos.aunSinMeses' : 'trofeos.ultimos12')}
          />
          {cerca ? (
            <StatCard
              label={t('trofeos.loMasCerca')}
              value={(
                <span className={s.unaLinea} title={nombre(cerca)}>
                  {/* El nombre de los meses apuntados no cabe. */}
                  {cerca.pista.codigo === 'APUNTADOS' ? cantidad(cerca.pista, cerca.trofeo.objetivo!) : nombre(cerca)}
                </span>
              )}
              hint={deTanto(cerca.pista, cerca.trofeo)}
              onClick={() => abrir(cerca.trofeo.codigo)}
            />
          ) : paso ? (
            <StatCard
              label={t('trofeos.loMasCerca')}
              value={<span title={nombre(paso)}>{corto(paso)}</span>}
              hint={data.conseguidos === 0 ? t('trofeos.primero') : t('trofeos.siguiente')}
              onClick={() => abrir(paso.trofeo.codigo)}
            />
          ) : (
            <StatCard label={t('trofeos.loMasCerca')} value="—" />
          )}
        </StatGrid>
      </div>

      <div className={`${lado.cuerpo} pantalla-cuerpo`} data-panel={clave ? true : undefined}>
        <section className={`card pantalla-cuerpo ${s.lista}`} aria-label={t('nav.trofeos')}>
          <div className={s.barra}>
            <h2>
              {t(vista === 'pista' ? 'trofeos.todos' : 'trofeos.conseguidos')}
              {estado && <small>{estado}</small>}
            </h2>
            {esEntornoDePruebas() && (
              <Desplegable boton={t('trofeos.prueba.verAviso')}>
                {(cerrar) => (
                  <>
                    {(Object.keys(AVISOS_DE_PRUEBA) as AvisoDePrueba[]).map((k) => (
                      <button key={k} type="button" className={lado.opcion} onClick={() => { cerrar(); setPrueba(k) }}>
                        {t(`trofeos.prueba.${k}`)}
                      </button>
                    ))}
                  </>
                )}
              </Desplegable>
            )}
            <Menu
              ariaLabel={t('trofeos.ver')}
              valor={vista}
              opciones={[
                { value: 'pista', label: t('trofeos.porPista'), detalle: t('trofeos.porPistaDetalle') },
                { value: 'fecha', label: t('trofeos.porFecha'), detalle: t('trofeos.porFechaDetalle') },
              ]}
              onChange={(v) => ir(null, v)}
            />
          </div>
          <div className="pantalla-scroll">
            {vista === 'pista'
              ? data.pistas.map((p) => <Pista key={p.codigo} p={p} abierto={codigo} onAbrir={abrir} />)
              : <PorFecha pistas={data.pistas} abierto={codigo} onAbrir={abrir} />}
          </div>
        </section>
        {clave && (
          <div ref={panel} className={lado.panel}>
            {abierto
              ? <PanelTrofeo key={codigo} x={abierto} cierre={data.cierre} onClose={() => ir(null)} />
              : <PanelRangos datos={data} onClose={() => ir(null)} />}
          </div>
        )}
      </div>
      {prueba && <AvisoTrofeos aviso={AVISOS_DE_PRUEBA[prueba]} datos={data} onClose={() => setPrueba(null)} />}
    </div>
  )
}

interface ListaProps {
  abierto: string | null
  onAbrir: (codigo: string) => void
}

function Pista({ p, abierto, onAbrir }: { p: PistaTrofeos } & ListaProps) {
  const { t, pista, nombre, corto, mes, deTanto, num } = useTextos()
  const toca = siguiente(p)
  const a = toca ? avance(p, toca) : null
  const hechos = p.trofeos.filter((x) => x.estado !== 'SIN_CONSEGUIR').length
  const pie = (x: ConPista['trofeo']) => {
    if (x.estado === 'EN_RIESGO') return <small className={s.riesgo}>{t('trofeos.enRiesgo')}</small>
    if (x.estado === 'CONSEGUIDO') return <small>{mes(x.fecha!)}</small>
    if (x !== toca) return null
    if (a == null) return <small>{t('trofeos.siguiente')}</small>
    return (
      <>
        <ProgressBar value={a} className={s.fina} />
        <small>{t('trofeos.de', { a: num(actual(p) ?? 0), b: num(x.objetivo ?? 0) })}</small>
      </>
    )
  }
  return (
    <section className={s.pista}>
      <div className={s.cabeza}>
        <h3>{pista(p)}</h3>
        <span>
          {t('trofeos.de', { a: hechos, b: p.trofeos.length })}
          {p.viva && <i className={s.vivo} title={t('trofeos.comoSeMantiene')}>{t('trofeos.vivo')}</i>}
        </span>
      </div>
      <div>
        <div className={s.medallas} data-pocas={p.trofeos.length <= 3 || undefined}>
          {p.trofeos.map((x) => {
            const ESTADO = { SIN_CONSEGUIR: 'sinConseguir', CONSEGUIDO: 'conseguido', EN_RIESGO: 'enRiesgo', EN_PAUSA: 'enPausa' }
            return (
              <button
                key={x.codigo}
                type="button"
                className={s.medalla}
                data-lejos={(x.estado === 'SIN_CONSEGUIR' && x !== toca) || undefined}
                aria-pressed={x.codigo === abierto}
                aria-label={`${nombre({ pista: p, trofeo: x })}, ${t(`trofeos.${ESTADO[x.estado]}`).toLowerCase()}`}
                onClick={() => onAbrir(x.codigo)}
              >
                <Medalla pista={p.codigo} metal={x.metal} estado={x.estado} />
                <b>{corto({ pista: p, trofeo: x })}</b>
                {pie(x)}
              </button>
            )
          })}
        </div>
        {toca && (
          <div className={s.enMovil}>
            <p>
              <span>
                {t(toca.estado === 'EN_PAUSA' ? 'trofeos.paraRecuperarlo' : 'trofeos.siguiente')}: <b>{nombre({ pista: p, trofeo: toca })}</b>
              </span>
              {a != null && <span>{deTanto(p, toca)}</span>}
            </p>
            {a != null && <ProgressBar value={a} className={s.fina} />}
          </div>
        )}
      </div>
    </section>
  )
}

function PorFecha({ pistas, abierto, onAbrir }: { pistas: PistaTrofeos[] } & ListaProps) {
  const { t, soloMes, pista, nombre } = useTextos()
  const lista = todos(pistas)
    .filter((x) => x.trofeo.fecha)
    .sort((a, b) => b.trofeo.fecha!.localeCompare(a.trofeo.fecha!))
  if (!lista.length) return <p className={s.vacio}>{t('trofeos.ninguno')}</p>
  const anios = [...new Set(lista.map((x) => x.trofeo.fecha!.slice(0, 4)))]
  return (
    <>
      {anios.map((anio) => {
        const suyos = lista.filter((x) => x.trofeo.fecha!.startsWith(anio))
        return (
          <section key={anio}>
            <h3 className={s.anio}>{anio}<small>{t('trofeos.aviso.nTrofeos', { count: suyos.length })}</small></h3>
            {suyos.map((x) => {
              const e = x.trofeo.estado
              return (
                <button
                  key={x.trofeo.codigo}
                  type="button"
                  className={s.fila}
                  aria-pressed={x.trofeo.codigo === abierto}
                  onClick={() => onAbrir(x.trofeo.codigo)}
                >
                  <span>{soloMes(x.trofeo.fecha!)}</span>
                  <Medalla pista={x.pista.codigo} metal={x.trofeo.metal} estado={e} />
                  <span>
                    <b>{nombre(x)}</b>
                    <small>
                      {pista(x.pista)}
                      {e === 'EN_PAUSA' || e === 'EN_RIESGO' ? `, ${t(e === 'EN_PAUSA' ? 'trofeos.enPausa' : 'trofeos.enRiesgo').toLowerCase()}` : ''}
                    </small>
                  </span>
                  <span>{t(`trofeos.metales.${x.trofeo.metal}`)}</span>
                </button>
              )
            })}
          </section>
        )
      })}
    </>
  )
}
