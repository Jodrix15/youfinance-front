import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HuchasPlegadas } from '@/components/huchas/HuchasDeCuenta'
import PanelHucha from '@/components/huchas/PanelHucha'
import AnadirModal from '@/components/patrimonio/AnadirModal'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import EditarModal from '@/components/patrimonio/EditarModal'
import FiltrarModal from '@/components/patrimonio/FiltrarModal'
import GraficoDesglose from '@/components/patrimonio/GraficoDesglose'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import GrupoModal from '@/components/patrimonio/GrupoModal'
import Icono from '@/components/patrimonio/Icono'
import Minigrafico from '@/components/patrimonio/Minigrafico'
import Resumen from '@/components/patrimonio/Resumen'
import {
  RANGOS,
  cambio,
  detalleElemento,
  enumerar,
  fechaCorta,
  hace,
  nombreElemento,
  ordenarGrupos,
  type Grupo,
} from '@/components/patrimonio/comun'
import EmptyState from '@/components/ui/EmptyState'
import IconButton from '@/components/ui/IconButton'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import {
  useBorrarGrupo,
  useCambiarElemento,
  useHuchas,
  usePatrimonio,
  usePatrimonioEvolucion,
  useReabrirCuenta,
} from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { ElementoPatrimonio, RangoPatrimonio } from '@/types/api'
import panel from '@/components/inversiones/Cartera.module.css'
import Cabecera from '@/components/layout/Cabecera'
import s from './Cuentas.module.css'

type Orden = 'normal' | 'mayor' | 'menor'
type Ventana =
  | { tipo: 'anadir' | 'filtrar' }
  | { tipo: 'editar'; clave: string }
  | { tipo: 'grupo'; grupo: Grupo | null }

/** Todo lo que se tiene y lo que se debe, por grupos. Las cifras las calcula el back. */
export default function Cuentas() {
  const [rango, setRango] = useState<RangoPatrimonio>('M1')
  const [grafico, setGrafico] = useState<'evolucion' | 'desglose'>('evolucion')
  const [paso, setPaso] = useState<'MES' | 'TRIMESTRE'>('MES')
  const [orden, setOrden] = useState<Orden>('normal')
  const [fuera, setFuera] = useState<string[]>([])
  const [plegados, setPlegados] = useState<string[]>([])
  const [editando, setEditando] = useState(false)
  const [verOcultas, setVerOcultas] = useState(false)
  const [ventana, setVentana] = useState<Ventana | null>(null)
  /** Cuentas con sus huchas recogidas. */
  const [recogidas, setRecogidas] = useState<number[]>([])
  const [huchaId, setHuchaId] = useState<number | null>(null)
  const cerrar = () => setVentana(null)

  const { data, isLoading, isError, error } = usePatrimonio()
  const { data: enHuchas } = useHuchas()
  const reabrir = useReabrirCuenta()
  const mostrar = useCambiarElemento()
  const borrarGrupo = useBorrarGrupo()
  const confirm = useConfirm()

  const todos = data?.elementos ?? []
  const elegidos = todos.filter((e) => !fuera.includes(e.clave))
  const filtrado = elegidos.length < todos.length
  // Lo excluido no suma, salvo que el filtro no deje otra cosa.
  const soloExcluidos = filtrado && elegidos.every((e) => e.excluida)
  const cuentan = elegidos.filter((e) => !e.excluida || soloExcluidos)
  const solo = filtrado ? cuentan.map((e) => e.clave) : []
  const evolucion = usePatrimonioEvolucion(rango, 'AUTO', solo)
  // Los cambios de cada fila, también los de las que no suman.
  const excluidos = elegidos.filter((e) => !cuentan.includes(e)).map((e) => e.clave)

  if (isLoading)
    return (
      <div className={s.carga}>
        <Skeleton height={330} radius="var(--r-lg)" />
        <Skeleton height={240} radius="var(--r-lg)" />
      </div>
    )
  if (isError || !data) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (todos.length === 0)
    return (
      <div className="card">
        <EmptyState
          message="Aún no tienes cuentas. Añade la primera para ver aquí todo lo que tienes y lo que debes."
          actionLabel="Añadir tu primera cuenta"
          onAction={() => setVentana({ tipo: 'anadir' })}
        />
        {ventana?.tipo === 'anadir' && <AnadirModal onClose={cerrar} />}
      </div>
    )

  const hucha = enHuchas?.huchas.find((h) => h.id === huchaId && !h.archivadaEl)
  const ev = evolucion.data
  const frase = RANGOS.find((r) => r.value === rango)?.frase ?? ''
  const valoresDe = (clave: string) => ev?.elementos.find((x) => x.clave === clave)?.valores
  const grupos = ordenarGrupos(data.grupos)
  const subtotal = (g: Grupo) =>
    Math.round(cuentan.filter((e) => e.grupo === g.clave).reduce((t, e) => t + Number(e.valor), 0) * 100) / 100
  const neto = cuentan.reduce((t, e) => t + (e.clase === 'DEUDA' ? -1 : 1) * Number(e.valor), 0)

  const visibles = elegidos.filter((e) => !e.cerradaEl && !e.oculta)
  const apartadas = todos.filter((e) => e.cerradaEl || e.oculta)
  const signo = orden === 'mayor' ? -1 : 1
  const enOrden = orden === 'normal' ? grupos : [...grupos].sort((a, b) => (subtotal(a) - subtotal(b)) * signo)
  const editado = ventana?.tipo === 'editar' ? todos.find((e) => e.clave === ventana.clave) : undefined

  async function traer(e: ElementoPatrimonio) {
    try {
      if (e.cerradaEl) await reabrir.mutateAsync(e.id as number)
      else await mostrar.mutateAsync({ clave: e.clave, oculta: false })
      notifyOk(e.cerradaEl ? 'Cuenta reabierta' : 'Vuelve a verse en la lista')
    } catch (err) {
      notifyError(err)
    }
  }

  async function quitarGrupo(g: Grupo) {
    const ok = await confirm({
      title: 'Eliminar grupo',
      message: <>¿Eliminar el grupo <strong>{g.titulo}</strong>? Sus cuentas no se borran: vuelven al grupo de su tipo.</>,
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await borrarGrupo.mutateAsync(g.id as number)
      notifyOk('Grupo eliminado')
    } catch (err) {
      notifyError(err)
    }
  }

  const fila = (e: ElementoPatrimonio, g: Grupo) => {
    const valores = valoresDe(e.clave)
    const delta = excluidos.includes(e.clave)
      ? null
      : <CambioTexto cambio={cambio(ev, valores, frase)} deuda={g.deDeudas} />
    const cuenta = e.clase === 'CORRIENTE' ? enHuchas?.cuentas.find((c) => c.id === e.id) : undefined
    const huchas = cuenta ? enHuchas!.huchas.filter((h) => h.cuentaId === cuenta.id && !h.archivadaEl) : []
    const conHuchas = !!cuenta && huchas.length > 0
    const recogida = conHuchas && recogidas.includes(cuenta.id)
    const detalle = <small>{detalleElemento(e)}{e.excluida && ' · no cuenta en el patrimonio'}</small>
    return (
      <div key={e.clave} className={s.entera}>
      <div className={s.cuenta}>
        <Icono clase={e.clase} color={g.color} />
        {conHuchas ? (
          <div className={s.conHuchas}>
            <Link className={s.nombre} to={`/cuentas/${e.clave}`}><span>{nombreElemento(e)}</span></Link>
            <button
              type="button"
              aria-expanded={!recogida}
              aria-label={`Huchas de ${cuenta.nombre}`}
              onClick={() => setRecogidas((l) => (recogida ? l.filter((x) => x !== cuenta.id) : [...l, cuenta.id]))}
            >
              {huchas.length} {huchas.length === 1 ? 'hucha' : 'huchas'}<span> · {formatEur(Number(cuenta.libre))} libres</span><i aria-hidden="true">›</i>
            </button>
            {detalle}
          </div>
        ) : (
          <Link className={s.nombre} to={`/cuentas/${e.clave}`}>
            <span>{nombreElemento(e)}</span>
            {detalle}
          </Link>
        )}
        <span className={s.delta}>{delta}</span>
        <span className={s.mini}><Minigrafico valores={valores} color={g.color} /></span>
        <span className={s.valor}>
          <b style={{ color: colorCifra(e.clase === 'DEUDA' ? 'deuda' : 'saldo', Number(e.valor)) }}>{formatEur(Number(e.valor))}</b>
          <small className={s.hace}>{hace(e.actualizado)}</small>
          <span className={s.deltaMovil}>{delta}</span>
        </span>
        {editando && e.id != null && (
          <button
            type="button"
            className={s.suave}
            aria-label={`Editar ${nombreElemento(e)}`}
            onClick={() => setVentana({ tipo: 'editar', clave: e.clave })}
          >
            Editar
          </button>
        )}
      </div>
      {conHuchas && !recogida && <HuchasPlegadas huchas={huchas} elegida={hucha?.id} onElegir={setHuchaId} />}
      </div>
    )
  }

  return (
    <div className="pantalla-fija">
      <Cabecera>
        <button type="button" className={s.suave} onClick={() => setVentana({ tipo: 'filtrar' })}>
          Filtrar{filtrado && ` (${elegidos.length} de ${todos.length})`}
        </button>
        {filtrado && <button type="button" className={s.enlace} onClick={() => setFuera([])}>Quitar el filtro</button>}
        <button type="button" className={s.btn} onClick={() => setVentana({ tipo: 'anadir' })}>+ Añadir cuenta</button>
      </Cabecera>

      <div className={`${panel.cuerpo} pantalla-cuerpo`} data-panel={hucha ? true : undefined}>
      <div className={`${panel.zona} pantalla-scroll`}>
        <section className={`card ${s.patrimonio}`} aria-label="Patrimonio neto">
          <div className={s.patrimonioArriba}>
            <div>
              <small>Patrimonio neto{filtrado && ' de lo filtrado'}</small>
              <div className={s.neto}>
                <b style={{ color: colorCifra('signo', neto) }}>{formatEur(neto)}</b>
                <CambioTexto cambio={cambio(ev, ev?.total, frase)} completo />
              </div>
            </div>
            <div className={s.menus}>
              <Select
                value={grafico}
                options={[{ value: 'evolucion', label: 'Evolución' }, { value: 'desglose', label: 'Desglose' }]}
                onChange={setGrafico}
                ariaLabel="Qué enseña el gráfico"
              />
              {grafico === 'evolucion' ? (
                <Select value={rango} options={RANGOS} onChange={setRango} ariaLabel="Periodo" />
              ) : (
                <Select
                  value={paso}
                  options={[{ value: 'MES', label: 'Por meses' }, { value: 'TRIMESTRE', label: 'Por trimestres' }]}
                  onChange={setPaso}
                  ariaLabel="Agrupar por"
                />
              )}
            </div>
          </div>
          {grafico === 'desglose' ? (
            <Desglose paso={paso} solo={solo} grupos={grupos} />
          ) : ev ? (
            <>
              <div className={s.grafico}>
                <GraficoEvolucion
                  fechas={ev.fechas}
                  series={[
                    { nombre: 'Patrimonio neto', valores: ev.total, color: '#2f81f7', area: true },
                    // Mientras falten valores, al menos se ve el dinero en cuentas, que sí se sabe.
                    ...(ev.total.includes(null)
                      ? [{ nombre: 'Solo el dinero en cuentas', valores: ev.cuentas, color: '#6e7681', discontinua: true }]
                      : []),
                  ]}
                />
              </div>
              {ev.faltan.length > 0 && (
                <p className={s.aviso}>
                  {ev.completoDesde && `Antes del ${fechaCorta(ev.completoDesde)} no`}
                  {!ev.completoDesde && 'No'} se puede calcular el patrimonio: no se sabe cuánto había en {enumerar(ev.faltan)}.
                  {' '}En las inversiones puedes ponerlo tú: entra en la cuenta y pulsa «Poner los meses pasados».
                </p>
              )}
            </>
          ) : (
            <Skeleton height={250} />
          )}
        </section>

        <div className={s.columnas} data-panel={hucha ? true : undefined}>
          <div>
            <div className={s.barraLista}>
              <h2>{visibles.length} {visibles.length === 1 ? 'cuenta' : 'cuentas'}</h2>
              {editando ? (
                <>
                  <button type="button" className={s.suave} onClick={() => setVentana({ tipo: 'grupo', grupo: null })}>+ Nuevo grupo</button>
                  <button type="button" className={s.btn} onClick={() => setEditando(false)}>Listo</button>
                </>
              ) : (
                <>
                  <div className={s.ordenar}>
                    <Select
                      value={orden}
                      options={[
                        { value: 'normal', label: 'Orden normal' },
                        { value: 'mayor', label: 'De mayor a menor' },
                        { value: 'menor', label: 'De menor a mayor' },
                      ]}
                      onChange={setOrden}
                      ariaLabel="Ordenar"
                    />
                  </div>
                  <button type="button" className={s.suave} onClick={() => setEditando(true)}>Editar</button>
                </>
              )}
            </div>

            {enOrden.map((g) => {
              const suyas = visibles.filter((e) => e.grupo === g.clave)
              if (orden !== 'normal') suyas.sort((a, b) => (Number(a.valor) - Number(b.valor)) * signo)
              const conOcultas = elegidos.some((e) => e.grupo === g.clave && e.oculta && !e.cerradaEl && !e.excluida)
              if (suyas.length === 0 && !conOcultas && !(editando && g.id != null)) return null
              const abierto = editando || !plegados.includes(g.clave)
              return (
                <section key={g.clave} className={`card ${s.grupo}`} aria-label={g.titulo}>
                  <div className={s.grupoCabecera}>
                    <button
                      type="button"
                      className={s.plegar}
                      aria-expanded={abierto}
                      onClick={() =>
                        setPlegados((l) => (l.includes(g.clave) ? l.filter((x) => x !== g.clave) : [...l, g.clave]))}
                    >
                      <span aria-hidden="true" className={s.flecha}>›</span>
                      <h3>{g.titulo}</h3>
                      <CambioTexto
                        cambio={cambio(ev, ev?.grupos.find((x) => x.clave === g.clave)?.valores, frase)}
                        deuda={g.deDeudas}
                        completo
                      />
                      <b style={{ color: colorCifra(g.deDeudas ? 'deuda' : 'saldo', subtotal(g)) }}>{formatEur(subtotal(g))}</b>
                    </button>
                    {editando && g.id != null && (
                      <>
                        <IconButton icon="edit" label={`Cambiar el nombre de ${g.titulo}`} onClick={() => setVentana({ tipo: 'grupo', grupo: g })} />
                        <IconButton icon="delete" danger label={`Eliminar el grupo ${g.titulo}`} onClick={() => quitarGrupo(g)} />
                      </>
                    )}
                  </div>
                  {abierto && suyas.map((e) => fila(e, g))}
                  {abierto && suyas.length === 0 && !conOcultas && (
                    <p className={s.vacio}>Sin cuentas. Edita una para traerla a este grupo.</p>
                  )}
                  {abierto && conOcultas && <p className={s.vacio}>El total incluye cuentas ocultas.</p>}
                </section>
              )
            })}

            {apartadas.length > 0 && (
              <button type="button" className={s.enlace} aria-expanded={verOcultas} onClick={() => setVerOcultas((v) => !v)}>
                {verOcultas ? 'Esconder' : 'Ver'} ocultas y cerradas ({apartadas.length})
              </button>
            )}
            {verOcultas && apartadas.length > 0 && (
              <section className={`card ${s.grupo}`} aria-label="Ocultas y cerradas">
                {apartadas.map((e) => (
                  <div key={e.clave} className={s.apartada}>
                    <Link className={s.nombre} to={`/cuentas/${e.clave}`}>
                      <span>{nombreElemento(e)}</span>
                      <small>{e.cerradaEl ? `Cerrada el ${fechaCorta(e.cerradaEl)}` : e.excluida ? 'Oculta, no cuenta' : 'Oculta, sigue contando'}</small>
                    </Link>
                    <button type="button" className={s.suave} onClick={() => traer(e)}>{e.cerradaEl ? 'Reabrir' : 'Mostrar'}</button>
                  </div>
                ))}
              </section>
            )}
          </div>
          {!hucha && <Resumen grupos={grupos} elementos={elegidos} subtotal={subtotal} />}
        </div>
      </div>
      {hucha && <PanelHucha key={hucha.id} resumen={enHuchas!} hucha={hucha} onClose={() => setHuchaId(null)} />}
      </div>

      {ventana?.tipo === 'anadir' && <AnadirModal onClose={cerrar} />}
      {ventana?.tipo === 'filtrar' && (
        <FiltrarModal grupos={grupos} elementos={todos} fuera={fuera} onAplicar={setFuera} onClose={cerrar} />
      )}
      {ventana?.tipo === 'grupo' && <GrupoModal grupo={ventana.grupo} onClose={cerrar} />}
      {editado && <EditarModal elemento={editado} grupos={grupos} onClose={cerrar} />}
    </div>
  )
}

function Desglose({ paso, solo, grupos }: { paso: 'MES' | 'TRIMESTRE'; solo: string[]; grupos: Grupo[] }) {
  const { data, isError, error } = usePatrimonioEvolucion('TODO', paso, solo)
  if (isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!data) return <Skeleton height={250} />
  return (
    <>
      <div className={s.grafico}><GraficoDesglose ev={data} grupos={grupos} porTrimestre={paso === 'TRIMESTRE'} /></div>
      {data.faltan.length > 0 && (
        <p className={s.aviso}>Donde falta una barra o un punto no se sabe cuánto había en {enumerar(data.faltan)}.</p>
      )}
    </>
  )
}
