import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  useCategorias,
  useCrearCategoria,
  useCuentas,
  useEditarMovimientos,
  useMovimientosDeHuchas,
  useMovimientosPaginados,
} from '@/hooks/useFinance'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Flotante from '@/components/ui/Flotante'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import { useBorrarConAviso } from '@/components/cuentas/useBorrarConAviso'
import TablaMovimientos, { type AccionesFila } from '@/components/movimientos/TablaMovimientos'
import ListaMovil from '@/components/movimientos/ListaMovil'
import EditarVarios from '@/components/movimientos/EditarVarios'
import FiltroFechas from '@/components/movimientos/FiltroFechas'
import FiltrosActivos from '@/components/movimientos/FiltrosActivos'
import PanelFiltros from '@/components/movimientos/PanelFiltros'
import { deLaPagina, type Orden } from '@/components/movimientos/comun'
import { SIN_FILTROS, TODOS_LOS_TIPOS, type Filtros } from '@/components/movimientos/filtros'
import { apiErrorMessage } from '@/lib/api'
import { descargarCsv, movimientosACsv, nombreFichero } from '@/lib/exportarCsv'
import { hoyISO, tituloDia } from '@/lib/fecha'
import { financeApi } from '@/lib/finance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { CUALQUIER_FECHA, esteMes, iguales, type Periodo } from '@/lib/periodo'
import type { Movimiento, TransaccionResponse } from '@/types/api'
import panelFicha from '@/components/inversiones/Cartera.module.css'
import f from './Movimientos.module.css'
import fil from '@/components/movimientos/Filtros.module.css'
import s from '@/components/movimientos/Movimientos.module.css'

// Por páginas, no sin fin; en el móvil, más cortas.
const SIZE = 50
const SIZE_MOVIL = 25

/** «1,2» de la dirección. Mientras no hay lista se dan por buenos; después, solo los que existen. */
function idsDe(valor: string | null, lista?: { id: number }[]): number[] {
  const ids = [...new Set((valor ?? '').split(',').map(Number).filter((n) => n > 0))]
  return lista ? ids.filter((id) => lista.some((x) => x.id === id)) : ids
}

/** Qué hay abierto a un lado (o encima, en pantallas estrechas). */
type Lateral = { tipo: 'detalle'; id: number } | { tipo: 'varios' } | null

/** La lista dentro de la ficha de una cuenta: solo la suya, y el detalle en el hueco de la ficha. */
export interface EnFicha {
  cuentaId: number
  conHuchas: boolean
  cerrada: boolean
  hueco: HTMLElement | null
  onPanel: (abierto: boolean) => void
  onHucha: (hucha: number, apunte: string) => void
  /** Cierra el detalle si se puede; false = hay cambios y se sigue editando. */
  ref: Ref<{ cerrar: () => Promise<boolean> }>
}

/**
 * Todos los movimientos, de una cuenta o de todas. Aquí se apuntan, corrigen,
 * ordenan y borran. La ficha de una cuenta usa esta misma lista, con `ficha`.
 */
export default function Movimientos({ ficha }: { ficha?: EnFicha }) {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const enFicha = !!ficha
  // Sin sitio para la tabla: lista de dos líneas y el detalle en una ventana.
  const estrecha = useMediaQuery('(max-width: 1023px)')
  const { data: cuentas } = useCuentas()
  const { data: categorias } = useCategorias()
  const editarMovimientos = useEditarMovimientos()
  const nuevaCategoria = useCrearCategoria()
  const { borrar } = useBorrarConAviso()

  // Cuentas y categorías van en la dirección, para poder enlazarlas desde otras pantallas.
  const [params, setParams] = useSearchParams()
  const [catsFicha, setCatsFicha] = useState<number[]>([])
  const cuentaIds = ficha ? [ficha.cuentaId] : idsDe(params.get('cuenta'), cuentas)
  const categoriaIds = ficha ? catsFicha : idsDe(params.get('categoria'), categorias)
  // Con una sola, la pantalla es la de esa cuenta.
  const cuenta = cuentaIds.length === 1 ? cuentas?.find((c) => c.id === cuentaIds[0]) : undefined

  const [resto, setResto] = useState({ tipos: SIN_FILTROS.tipos, min: '', max: '' })
  const filtros: Filtros = { ...resto, cuentas: cuentaIds, categorias: categoriaIds }
  // Quien llega desde una cuenta o una categoría quiere ver todo lo suyo, no solo lo de este mes.
  const [periodo, setPeriodo] = useState<Periodo>(() =>
    ficha || params.has('cuenta') || params.has('categoria') ? CUALQUIER_FECHA : esteMes(),
  )
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [orden, setOrden] = useState<{ campo: Orden; dir: 'asc' | 'desc' }>({
    campo: 'fechaTransaccion',
    dir: 'desc',
  })

  const [alta, setAlta] = useState(false)
  const [lateral, setLateral] = useState<Lateral>(null)
  // Los marcados se guardan enteros: pueden ser de otra página de la lista.
  const [marcados, setMarcados] = useState<Map<number, Movimiento>>(new Map())
  const [marcando, setMarcando] = useState(false)
  // Hay cambios sin guardar en el panel.
  const sucio = useRef(false)
  const abridor = useRef<HTMLElement | null>(null)
  const colRef = useRef<HTMLDivElement>(null)

  function reiniciarLista() {
    setPage(0)
    setMarcados(new Map())
    setLateral((l) => (l?.tipo === 'varios' ? null : l))
  }

  useEffect(() => {
    const t = search.trim()
    if (t === q) return
    const espera = setTimeout(() => {
      setQ(t)
      reiniciarLista()
    }, 300)
    return () => clearTimeout(espera)
  }, [search, q])

  // Texto que llega del buscador general (?q=): se busca en todas las fechas y sale
  // de la dirección, para que después mande lo que se escriba aquí.
  const textoPedido = params.get('q')
  // Y el periodo y el tipo que pide un enlace (?tipo=GASTO&desde=…&hasta=…).
  const desdePedido = params.get('desde')
  const hastaPedido = params.get('hasta')
  const tipoPedido = params.get('tipo')
  useEffect(() => {
    if (enFicha || (!desdePedido && !hastaPedido && !tipoPedido)) return
    setPeriodo({ desde: desdePedido ?? '', hasta: hastaPedido ?? '' })
    setResto({ tipos: TODOS_LOS_TIPOS.filter((t) => t === tipoPedido), min: '', max: '' })
    reiniciarLista()
    setParams((p) => {
      const quedan = new URLSearchParams(p)
      for (const k of ['desde', 'hasta', 'tipo']) quedan.delete(k)
      return quedan
    }, { replace: true })
  }, [enFicha, desdePedido, hastaPedido, tipoPedido, setParams])
  useEffect(() => {
    if (enFicha || textoPedido === null) return
    setSearch(textoPedido)
    setQ(textoPedido.trim())
    setResto({ tipos: [], min: '', max: '' })
    setPeriodo(CUALQUIER_FECHA)
    reiniciarLista()
    setParams({}, { replace: true })
  }, [enFicha, textoPedido, setParams])

  function cambiarPeriodo(p: Periodo) {
    setPeriodo(p)
    reiniciarLista()
  }
  function cambiarFiltros({ cuentas, categorias, ...otros }: Filtros) {
    setResto(otros)
    if (ficha) {
      setCatsFicha(categorias)
      return reiniciarLista()
    }
    setParams(
      {
        ...(cuentas.length > 0 && { cuenta: cuentas.join(',') }),
        ...(categorias.length > 0 && { categoria: categorias.join(',') }),
      },
      { replace: true },
    )
    reiniciarLista()
  }
  function ordenar(campo: Orden) {
    setOrden((o) => ({ campo, dir: o.campo === campo && o.dir === 'desc' ? 'asc' : 'desc' }))
    setPage(0)
  }

  const busqueda = {
    sort: `${orden.campo},${orden.dir}`,
    cuentaId: cuentaIds,
    categoriaId: categoriaIds,
    tipo: resto.tipos,
    desde: periodo.desde || undefined,
    hasta: periodo.hasta || undefined,
    importeMin: resto.min === '' ? undefined : Number(resto.min),
    importeMax: resto.max === '' ? undefined : Number(resto.max),
    q: q || undefined,
  }
  const size = estrecha ? SIZE_MOVIL : SIZE
  const query = useMovimientosPaginados({ page, size, ...busqueda })
  const data = query.data
  const filas = data?.contenido ?? []
  const totalPaginas = data?.totalPaginas ?? 0
  const total = data?.totalElementos ?? 0
  const diferencia = Number(data?.diferencia ?? 0)
  const porDia = orden.campo === 'fechaTransaccion'
  // Los totales vienen del back porque un día puede seguir en la página siguiente.
  const dias = new Map((data?.dias ?? []).map((d) => [d.fecha, d]))

  // Uno en concreto (?ver=12), cuando ya está en la lista.
  const verPedido = params.get('ver')
  const pedido = verPedido && !desdePedido ? filas.find((m) => String(m.id) === verPedido) : undefined
  useEffect(() => {
    if (enFicha || !pedido) return
    setUltimoAbierto(pedido)
    setLateral({ tipo: 'detalle', id: pedido.id })
    setParams((p) => {
      const quedan = new URLSearchParams(p)
      quedan.delete('ver')
      return quedan
    }, { replace: true })
  }, [enFicha, pedido, setParams])

  // Al borrar o mover lo último de la última página, esa página deja de existir.
  useEffect(() => {
    if (data && !query.isPlaceholderData && page > 0 && page >= data.totalPaginas)
      setPage(Math.max(0, data.totalPaginas - 1))
  }, [data, query.isPlaceholderData, page])

  // El detalle sigue abierto aunque el movimiento salga de la lista (al cambiarle la fecha, p. ej.).
  const [ultimoAbierto, setUltimoAbierto] = useState<Movimiento | null>(null)
  const abiertoId = lateral?.tipo === 'detalle' ? lateral.id : undefined
  const abierto =
    abiertoId === undefined
      ? undefined
      : (filas.find((m) => m.id === abiertoId) ?? (ultimoAbierto?.id === abiertoId ? ultimoAbierto : undefined))

  async function puedeDejarElPanel() {
    if (!lateral || !sucio.current) return true
    return confirm({
      title: 'Cambios sin guardar',
      message: 'En el panel hay cambios que no has guardado. ¿Los descartas?',
      confirmText: 'Descartar',
      cancelText: 'Seguir editando',
    })
  }
  /** El panel sigue abierto con lo guardado, aunque ya no esté en esta página. */
  function alGuardar(r: TransaccionResponse) {
    sucio.current = false
    if (ficha && r.cuentaId && r.cuentaId !== ficha.cuentaId) return cerrarLateral()
    if (abierto)
      setUltimoAbierto({ ...abierto, ...r, cuentaNombre: cuentas?.find((c) => c.id === r.cuentaId)?.nombreCuenta ?? abierto.cuentaNombre })
  }
  // Anterior y siguiente, sin volver a la lista.
  const pos = filas.findIndex((m) => m.id === abiertoId)
  async function irA(m: Movimiento | undefined) {
    if (!m || !(await puedeDejarElPanel())) return
    sucio.current = false
    setUltimoAbierto(m)
    setLateral({ tipo: 'detalle', id: m.id })
    requestAnimationFrame(() => listaRef.current?.querySelector('[data-abierta]')?.scrollIntoView({ block: 'nearest' }))
  }
  async function abrirLateral(l: NonNullable<Lateral>, m?: Movimiento) {
    if (l.tipo === 'detalle' && l.id === abiertoId) return cerrarLateral()
    const desde = document.activeElement as HTMLElement | null
    if (!(await puedeDejarElPanel())) return
    sucio.current = false
    abridor.current = desde
    if (m) setUltimoAbierto(m)
    setLateral(l)
    if (!estrecha)
      requestAnimationFrame(() =>
        colRef.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true }),
      )
  }
  function cerrarLateral() {
    sucio.current = false
    setLateral(null)
    abridor.current?.focus?.({ preventScroll: true })
  }

  const acciones: AccionesFila = {
    async editar(m, cambios, vista) {
      try {
        await editarMovimientos.mutateAsync({ ids: [m.id], cambios, vista: vista && (() => vista) })
        // La fila cambia de sitio o desaparece del filtro: se dice adónde ha ido.
        if (cambios.fecha) notifyOk(`Movido al ${tituloDia(cambios.fecha).detalle}`)
        if (cambios.categoriaId && categoriaIds.length > 0 && !categoriaIds.includes(cambios.categoriaId))
          notifyOk(`Pasado a ${vista?.categoriaNombre ?? 'la otra categoría'}`)
        if (cambios.cuentaId) notifyOk(`Pasado a ${vista?.cuentaNombre ?? 'la otra cuenta'}`)
      } catch (err) {
        notifyError(err)
      }
    },
    async crearCategoria(m, nombre, familia) {
      try {
        const creada = await nuevaCategoria.mutateAsync({
          nombre,
          tipo: m.tipoMovimiento,
          origenIngreso: familia,
        })
        acciones.editar(m, { categoriaId: creada.id }, { categoriaId: creada.id, categoriaNombre: nombre })
      } catch (err) {
        notifyError(err)
      }
    },
    async borrar(m) {
      if (!(await borrar([m]))) return
      quitarMarcas([m])
      if (abiertoId === m.id) cerrarLateral()
    },
    abrir: (m) => void abrirLateral({ tipo: 'detalle', id: m.id }, m),
    marcar(ms, marcado) {
      if (!marcado) return quitarMarcas(ms)
      setMarcados((antes) => new Map([...antes, ...ms.map((m) => [m.id, m] as const)]))
    },
  }

  function quitarMarcas(ms: Movimiento[]) {
    setMarcados((antes) => {
      const quedan = new Map(antes)
      ms.forEach((m) => quedan.delete(m.id))
      return quedan
    })
  }
  function dejarDeMarcar() {
    setMarcados(new Map())
    setMarcando(false)
    if (lateral?.tipo === 'varios') cerrarLateral()
  }

  // Con los datos de ahora: pueden haber cambiado en la tabla después de marcarlos.
  const elegidos = [...marcados.values()].map((m) => filas.find((x) => x.id === m.id) ?? m)
  const varios = lateral?.tipo === 'varios' && elegidos.length > 0

  // Exporta todo lo que cumple los filtros, no solo la página que se ve.
  const [exportando, setExportando] = useState(false)
  async function exportar() {
    setExportando(true)
    try {
      const todos: Movimiento[] = []
      for (let p = 0, paginas = 1; p < paginas; p++) {
        const r = await financeApi.movimientosPaginados({ page: p, size: 500, ...busqueda })
        todos.push(...r.contenido)
        paginas = r.totalPaginas
      }
      const nombre = cuenta ? nombreFichero(cuenta.nombreCuenta) : 'movimientos'
      descargarCsv(movimientosACsv(todos, !cuenta), `${nombre}-${hoyISO()}.csv`)
    } catch (error) {
      notifyError(error)
    } finally {
      setExportando(false)
    }
  }

  // Página o filtro nuevos: se empieza a leer por arriba.
  const listaRef = useRef<HTMLDivElement>(null)
  const zonaRef = useRef<HTMLDivElement>(null)
  const vista = JSON.stringify([page, busqueda])
  const vistaAnterior = useRef(vista)
  useEffect(() => {
    if (vistaAnterior.current === vista) return
    vistaAnterior.current = vista
    if (zonaRef.current) zonaRef.current.scrollTop = 0
    // Si lo que baja es la página, solo hace falta cuando la lista ha quedado por encima.
    // En la ficha baja el contenido, no la ventana.
    const tope = listaRef.current?.closest('.pantalla-scroll')?.getBoundingClientRect().top ?? 0
    if ((listaRef.current?.getBoundingClientRect().top ?? 0) < Math.max(0, tope)) listaRef.current?.scrollIntoView()
  }, [vista])

  // En la ficha, los nombres de las columnas y el día se paran debajo de la barra de la lista.
  const cabezaRef = useRef<HTMLDivElement>(null)
  const lista = !!data && !!cuentas
  useLayoutEffect(() => {
    const el = cabezaRef.current
    if (!enFicha || !el) return
    const medir = () => listaRef.current?.style.setProperty('--cabeza', `${el.offsetHeight}px`)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [enFicha, lista])

  // El dinero que va a una hucha no cambia el saldo: sale en gris y solo sin filtros.
  const { data: todosHuchas } = useMovimientosDeHuchas(ficha?.cuentaId ?? 0, !!ficha?.conHuchas)
  const limpia = ficha && porDia && !q && !categoriaIds.length && !resto.tipos.length && !resto.min && !resto.max
  const conHuchas = !!limpia && !!todosHuchas?.length
  const hayMas = page < totalPaginas - 1
  // Cada página lleva los suyos hasta donde empieza la siguiente: así no falta ni se repite ninguno.
  const { data: siguiente } = useMovimientosPaginados({ page: (page + 1) * size, size: 1, ...busqueda }, conHuchas && hayMas)
  const deHuchas = !conHuchas || query.isPlaceholderData ? [] : deLaPagina(todosHuchas, {
    desde: periodo.desde,
    hasta: periodo.hasta,
    dir: orden.dir,
    primera: page > 0 ? filas[0]?.fechaTransaccion : undefined,
    siguiente: hayMas ? (siguiente?.contenido[0]?.fechaTransaccion ?? filas.at(-1)?.fechaTransaccion) : undefined,
  })

  useImperativeHandle(ficha?.ref, () => ({
    async cerrar() {
      if (!(await puedeDejarElPanel())) return false
      sucio.current = false
      setLateral(null)
      return true
    },
  }))
  const conPanel = !estrecha && (!!abierto || (lateral?.tipo === 'varios' && marcados.size > 0))
  const avisar = ficha?.onPanel
  useEffect(() => avisar?.(conPanel), [avisar, conPanel])

  if (query.isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(query.error)}</p>
  if (!data || !cuentas)
    return (
      <div className="card">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} width="100%" height={34} style={{ marginBottom: 8 }} />
        ))}
      </div>
    )

  if (cuentas.length === 0)
    return (
      <EmptyState
        message="Para apuntar movimientos necesitas una cuenta."
        actionLabel="Crear una cuenta"
        onAction={() => navigate('/cuentas')}
      />
    )

  const todas = cuentaIds.length !== 1
  const enPanel = !estrecha
  const hayPanel = !!abierto || varios

  // En la ficha la cuenta no es un filtro.
  const elegibles = ficha ? { ...filtros, cuentas: [] } : filtros
  const puestos =
    elegibles.cuentas.length + categoriaIds.length + resto.tipos.length + (resto.min || resto.max ? 1 : 0)
  const totales = (
    <div className={s.totales}>
      <span>
        Ingresos <b style={{ color: 'var(--up)' }}>{formatEur(Number(data.ingresos))}</b>
      </span>
      <span>
        Gastos <b style={{ color: 'var(--down)' }}>{formatEur(Number(data.gastos))}</b>
      </span>
      <span>
        Diferencia{' '}
        <b style={{ color: diferencia >= 0 ? 'var(--up)' : 'var(--down)' }}>{formatEur(diferencia)}</b>
      </span>
    </div>
  )
  const filtrosLista = (
    <div className={s.filtros}>
      <input
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar en la descripción o la categoría"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <FiltroFechas periodo={periodo} onCambiar={cambiarPeriodo} />
      <Flotante
        className={`${fil.boton} ${fil.filtrar}`}
        titulo="Filtros"
        etiqueta={puestos ? `Filtros: ${puestos}` : 'Filtros'}
        boton={
          <>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 10.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 0 1h-3a.5.5 0 0 1-.5-.5m-2-3a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m-2-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5" />
            </svg>
            Filtros
            {puestos > 0 && <span className={fil.cuenta}>{puestos}</span>}
          </>
        }
      >
        {(cerrar) => (
          <PanelFiltros
            filtros={elegibles}
            sinCuentas={!!ficha}
            categorias={categorias ?? []}
            cuentas={cuentas}
            onAplicar={(x) => {
              cambiarFiltros(x)
              cerrar()
            }}
            onCancelar={cerrar}
          />
        )}
      </Flotante>
    </div>
  )
  const activos = (
    <FiltrosActivos filtros={elegibles} categorias={categorias ?? []} cuentas={cuentas} onCambiar={cambiarFiltros} />
  )

  const detalle = hayPanel && (
    <div ref={colRef} className={enPanel ? (ficha ? panelFicha.panel : s.panel) : undefined}>
      {varios ? (
        <EditarVarios
          movimientos={elegidos}
          categorias={categorias ?? []}
          cuentas={cuentas}
          enPanel={enPanel}
          onSucio={() => (sucio.current = true)}
          onClose={cerrarLateral}
          onHecho={dejarDeMarcar}
        />
      ) : (
        abierto && (
          <MovimientoModal
            // Si cambia en la tabla con el panel abierto, el panel se pone al día.
            key={JSON.stringify(abierto)}
            movimiento={abierto}
            enPanel={enPanel}
            onSucio={() => (sucio.current = true)}
            onClose={cerrarLateral}
            onGuardado={enPanel ? alGuardar : undefined}
            onAnterior={pos > 0 ? () => void irA(filas[pos - 1]) : undefined}
            onSiguiente={pos >= 0 && pos < filas.length - 1 ? () => void irA(filas[pos + 1]) : undefined}
          />
        )
      )}
    </div>
  )

  return (
    <div className={ficha ? s.enFicha : 'pantalla-fija'}>
      <div
        className={ficha ? undefined : `${s.cuerpo} ${s.llena} pantalla-cuerpo`}
        data-panel={(!ficha && enPanel && hayPanel) || undefined}
      >
        <div ref={listaRef} className={`card ${s.lista} ${ficha ? '' : 'pantalla-cuerpo'}`}>
          <div ref={cabezaRef} className={ficha ? s.cabezaFicha : undefined}>
            <div className={s.cabeza}>
              {ficha ? (
                <h3 className={s.tituloFicha}>Movimientos <small>{total}</small></h3>
              ) : estrecha ? (
                <div className="sec-title" style={{ marginBottom: 0 }}>
                  {cuenta ? cuenta.nombreCuenta : 'Movimientos'} ({total})
                </div>
              ) : (
                filtrosLista
              )}
              <div className={s.botones}>
                {estrecha && total > 0 && (
                  <button
                    type="button"
                    className={f.btnGhost}
                    onClick={() => (marcando ? dejarDeMarcar() : setMarcando(true))}
                  >
                    {marcando ? 'Dejar de marcar' : 'Marcar varios'}
                  </button>
                )}
                {!ficha?.cerrada && (
                  <button
                    type="button"
                    className={f.btnGhost}
                    onClick={() => navigate(cuenta ? `/importar?cuenta=${cuenta.id}` : '/importar')}
                  >
                    Importar CSV
                  </button>
                )}
                <button
                  type="button"
                  className={f.btnGhost}
                  onClick={exportar}
                  disabled={exportando || total === 0}
                >
                  {exportando ? 'Exportando…' : 'Exportar CSV'}
                </button>
                {!ficha?.cerrada && (
                  <button type="button" className={`${f.btn} ${s.anadir}`} onClick={() => setAlta(true)}>
                    + Añadir movimiento
                  </button>
                )}
              </div>
            </div>

            {(estrecha || ficha) && filtrosLista}
            {activos}
          </div>
          {estrecha && totales}

          <div
            ref={zonaRef}
            className={ficha ? undefined : `${s.zona} pantalla-scroll`}
            data-marcados={elegidos.length > 0 || undefined}
          >
            {filas.length === 0 && deHuchas.length === 0 ? (
              <p className={f.empty}>
                {limpia && iguales(periodo, CUALQUIER_FECHA) ? 'Todavía no hay movimientos.' : 'No hay movimientos con estos filtros.'}{' '}
                {!iguales(periodo, CUALQUIER_FECHA) && (
                  <button
                    type="button"
                    className={s.enlace}
                    onClick={() => cambiarPeriodo(CUALQUIER_FECHA)}
                  >
                    Ver los de cualquier fecha
                  </button>
                )}
              </p>
            ) : estrecha ? (
              <ListaMovil
                filas={filas}
                dias={dias}
                porDia={porDia}
                todas={todas}
                marcando={marcando}
                marcados={new Set(marcados.keys())}
                onMarcar={acciones.marcar}
                onAbrir={acciones.abrir}
                dir={orden.dir}
                deHuchas={deHuchas}
                onHucha={ficha?.onHucha}
              />
            ) : (
              <TablaMovimientos
                {...acciones}
                filas={filas}
                dias={dias}
                categorias={categorias ?? []}
                cuentas={cuentas}
                todas={todas}
                orden={orden}
                onOrdenar={ordenar}
                marcados={new Set(marcados.keys())}
                abierto={abiertoId}
                enFicha={!!ficha}
                deHuchas={deHuchas}
                onHucha={ficha?.onHucha}
              />
            )}
          </div>

          {elegidos.length > 0 && (
            <div className={s.barra} role="toolbar" aria-label="Movimientos marcados">
              <span>
                <b>{elegidos.length}</b> {elegidos.length === 1 ? 'marcado' : 'marcados'}
              </span>
              <button type="button" className={f.btn} onClick={() => !varios && void abrirLateral({ tipo: 'varios' })}>
                Editar
              </button>
              <button
                type="button"
                className="btn-ghost btn-ghost-danger"
                onClick={async () => {
                  if (!(await borrar(elegidos))) return
                  if (elegidos.some((m) => m.id === abiertoId)) cerrarLateral()
                  dejarDeMarcar()
                }}
              >
                Eliminar
              </button>
              <button type="button" className={`btn-ghost ${s.quitar}`} onClick={dejarDeMarcar}>
                Quitar marcas
              </button>
            </div>
          )}

          <div className={s.pie}>
            {!estrecha && totales}
            <div className={s.paginas}>
              <span>
                {totalPaginas > 1
                  ? `${page * size + 1}–${Math.min((page + 1) * size, total)} de ${total}`
                  : `${total} ${total === 1 ? 'movimiento' : 'movimientos'}`}
              </span>
              {totalPaginas > 1 && (
                <>
                  <button type="button" className={f.btnGhost} disabled={page <= 0} onClick={() => setPage(page - 1)}>
                    Anterior
                  </button>
                  <button
                    type="button"
                    className={f.btnGhost}
                    disabled={page >= totalPaginas - 1}
                    onClick={() => setPage(page + 1)}
                  >
                    Siguiente
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {ficha && enPanel ? ficha.hueco && createPortal(detalle, ficha.hueco) : detalle}
      </div>

      {alta && <MovimientoModal cuentaId={cuenta?.id} onClose={() => setAlta(false)} />}
    </div>
  )
}
