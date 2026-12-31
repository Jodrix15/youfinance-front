import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  useCategorias,
  useCrearCategoria,
  useCuentas,
  useEditarMovimientos,
  useMovimientosPaginados,
} from '@/hooks/useFinance'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import PosicionesCuentaEditable from '@/components/inversiones/PosicionesCuentaEditable'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import { TIPO_LABEL, TIPOS } from '@/components/cuentas/tiposMovimiento'
import { useBorrarConAviso } from '@/components/cuentas/useBorrarConAviso'
import SaldosCuentas from '@/components/movimientos/SaldosCuentas'
import TablaMovimientos, { type AccionesFila } from '@/components/movimientos/TablaMovimientos'
import ListaMovil from '@/components/movimientos/ListaMovil'
import EditarVarios from '@/components/movimientos/EditarVarios'
import type { Orden } from '@/components/movimientos/comun'
import { apiErrorMessage } from '@/lib/api'
import { descargarCsv, movimientosACsv, nombreFichero } from '@/lib/exportarCsv'
import { hoyISO, tituloDia } from '@/lib/fecha'
import { financeApi } from '@/lib/finance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import type { Movimiento, TipoMovimiento } from '@/types/api'
import f from './Movimientos.module.css'
import s from '@/components/movimientos/Movimientos.module.css'

// Por páginas, no sin fin; en el móvil, más cortas.
const SIZE = 50
const SIZE_MOVIL = 25
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const NOW = new Date()
// Años seleccionables: el actual y los 6 anteriores.
const ANIOS = Array.from({ length: 7 }, (_, i) => String(NOW.getFullYear() - i))

const TIPO_PLURAL = {
  GASTO: 'Gastos',
  INGRESO: 'Ingresos',
  INVERSION: 'Inversiones',
}

/** Qué hay abierto a un lado (o encima, en pantallas estrechas). */
type Lateral = { tipo: 'detalle'; id: number } | { tipo: 'varios' } | null

/**
 * Todos los movimientos, de una cuenta o de todas. Aquí se apuntan, corrigen,
 * ordenan y borran; Cuentas queda para ver y gestionar las cuentas.
 */
export default function Movimientos() {
  const navigate = useNavigate()
  const confirm = useConfirm()
  // Sin sitio para la tabla: lista de dos líneas y el detalle en una ventana.
  const estrecha = useMediaQuery('(max-width: 1023px)')
  const { data: cuentas } = useCuentas()
  const { data: categorias } = useCategorias()
  const editarMovimientos = useEditarMovimientos()
  const nuevaCategoria = useCrearCategoria()
  const { borrar } = useBorrarConAviso()

  // La cuenta va en la dirección para poder enlazarla desde Cuentas e Inversiones.
  const [params, setParams] = useSearchParams()
  const pedida = Number(params.get('cuenta')) || undefined
  const cuenta = cuentas?.find((c) => c.id === pedida)
  const cuentaId = cuentas && !cuenta ? undefined : pedida
  // La categoría también, para abrirla desde Ajustes.
  const catPedida = Number(params.get('categoria')) || undefined
  const categoria = categorias?.find((c) => c.id === catPedida)
  const categoriaId = categorias && !categoria ? undefined : catPedida

  const [fTipo, setFTipo] = useState<'TODOS' | TipoMovimiento>('TODOS')
  // Quien llega desde una categoría quiere ver todo lo suyo, no solo lo de este mes.
  const [fMes, setFMes] = useState(catPedida ? '' : String(NOW.getMonth() + 1))
  const [fAnio, setFAnio] = useState(catPedida ? '' : String(NOW.getFullYear()))
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [orden, setOrden] = useState<{ campo: Orden; dir: 'asc' | 'desc' }>({
    campo: 'fechaTransaccion',
    dir: 'desc',
  })

  const [alta, setAlta] = useState(false)
  const [importar, setImportar] = useState(false)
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
  useEffect(() => {
    if (textoPedido === null) return
    setSearch(textoPedido)
    setQ(textoPedido.trim())
    setFTipo('TODOS')
    setFMes('')
    setFAnio('')
    reiniciarLista()
    setParams({}, { replace: true })
  }, [textoPedido, setParams])

  function cambiarFiltro(fn: () => void) {
    fn()
    reiniciarLista()
  }
  function elegirCuenta(id?: number) {
    cambiarFiltro(() => cambiarParam('cuenta', id))
  }
  function cambiarParam(nombre: 'cuenta' | 'categoria', id?: number) {
    setParams(
      (antes) => {
        const p = new URLSearchParams(antes)
        if (id) p.set(nombre, String(id))
        else p.delete(nombre)
        return p
      },
      { replace: true },
    )
  }
  function elegirTipo(tipo: typeof fTipo) {
    cambiarFiltro(() => {
      setFTipo(tipo)
      if (categoria && tipo !== 'TODOS' && categoria.tipo !== tipo) cambiarParam('categoria')
    })
  }
  function ordenar(campo: Orden) {
    setOrden((o) => ({ campo, dir: o.campo === campo && o.dir === 'desc' ? 'asc' : 'desc' }))
    setPage(0)
  }

  const filtros = {
    sort: `${orden.campo},${orden.dir}`,
    cuentaId,
    categoriaId,
    tipo: fTipo === 'TODOS' ? undefined : fTipo,
    anio: fAnio === '' ? undefined : Number(fAnio),
    mes: fMes === '' ? undefined : Number(fMes),
    q: q || undefined,
  }
  const size = estrecha ? SIZE_MOVIL : SIZE
  const query = useMovimientosPaginados({ page, size, ...filtros })
  const data = query.data
  const filas = data?.contenido ?? []
  const totalPaginas = data?.totalPaginas ?? 0
  const total = data?.totalElementos ?? 0
  const diferencia = Number(data?.diferencia ?? 0)
  const porDia = orden.campo === 'fechaTransaccion'
  // Los totales vienen del back porque un día puede seguir en la página siguiente.
  const dias = new Map((data?.dias ?? []).map((d) => [d.fecha, d]))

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
        if (cambios.categoriaId && categoriaId && cambios.categoriaId !== categoriaId)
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
        const r = await financeApi.movimientosPaginados({ page: p, size: 500, ...filtros })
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
  const contRef = useRef<HTMLDivElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const zonaRef = useRef<HTMLDivElement>(null)
  const vista = JSON.stringify([page, filtros])
  const vistaAnterior = useRef(vista)
  useEffect(() => {
    if (vistaAnterior.current === vista) return
    vistaAnterior.current = vista
    if (zonaRef.current) zonaRef.current.scrollTop = 0
    // Si lo que baja es más que la lista, solo hace falta cuando esta ha quedado por encima.
    const arriba = (el: HTMLElement | null) => el?.getBoundingClientRect().top ?? 0
    if (arriba(listaRef.current) < Math.max(0, arriba(contRef.current))) listaRef.current?.scrollIntoView()
  }, [vista])

  if (query.isError) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(query.error)}</p>
  if (!data || !cuentas)
    return (
      <div>
        <div className={s.saldos}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} width="100%" height={54} radius="var(--r-md)" />
          ))}
        </div>
        <div className="card">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} width="100%" height={34} style={{ marginBottom: 8 }} />
          ))}
        </div>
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

  const todas = !cuentaId
  const enPanel = !estrecha
  const hayPanel = !!abierto || varios

  const conPosiciones = cuenta?.tipo === 'INVERSION'
  const delTipo = (categorias ?? []).filter((c) => fTipo === 'TODOS' || c.tipo === fTipo)
  const opcionesFiltro = (['GASTO', 'INGRESO', 'INVERSION'] as const).flatMap((t) =>
    opcionesCategoria(
      delTipo.filter((c) => c.tipo === t),
      (c) => String(c.id),
      (c) => c.nombre,
      // Con todos los tipos a la vez, el título dice de cuál es cada una.
      fTipo === 'TODOS' ? TIPO_PLURAL[t] : undefined,
    ),
  )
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
      <Select
        value={fTipo}
        options={[
          { value: 'TODOS', label: 'Tipo: todos' },
          ...TIPOS.map((t) => ({ value: t, label: TIPO_LABEL[t] })),
        ]}
        onChange={elegirTipo}
        ariaLabel="Filtrar por tipo"
      />
      <Select
        value={categoriaId ? String(categoriaId) : ''}
        options={[{ value: '', label: 'Categoría: todas' }, ...opcionesFiltro]}
        onChange={(v) => cambiarFiltro(() => cambiarParam('categoria', Number(v) || undefined))}
        buscable
        ariaLabel="Filtrar por categoría"
      />
      <Select
        value={fMes}
        options={[
          { value: '', label: 'Mes: todos' },
          ...MESES.map((mes, i) => ({ value: String(i + 1), label: mes })),
        ]}
        onChange={(v) => cambiarFiltro(() => setFMes(v))}
        ariaLabel="Filtrar por mes"
      />
      <Select
        value={fAnio}
        options={[{ value: '', label: 'Año: todos' }, ...ANIOS.map((y) => ({ value: y, label: y }))]}
        onChange={(v) => cambiarFiltro(() => setFAnio(v))}
        ariaLabel="Filtrar por año"
      />
      <input
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar en la descripción o la categoría"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {estrecha && totales}
    </div>
  )

  return (
    <div className="pantalla-fija">
      <SaldosCuentas cuentas={cuentas} elegida={cuentaId} onElegir={elegirCuenta} />

      {/* En una cuenta de inversión bajan juntas las posiciones y la lista: fijas no dejarían sitio. */}
      <div ref={contRef} className={conPosiciones ? 'pantalla-scroll' : 'pantalla-cuerpo'}>
        {conPosiciones && <PosicionesCuentaEditable cuentaId={cuenta.id} />}

        <div className={conPosiciones ? s.cuerpo : `${s.cuerpo} ${s.llena} pantalla-cuerpo`} data-panel={(enPanel && hayPanel) || undefined}>
          <div ref={listaRef} className={`card ${s.lista} ${conPosiciones ? '' : 'pantalla-cuerpo'}`}>
            <div className={s.cabeza}>
              {estrecha ? (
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
                <button
                  type="button"
                  className={f.btnGhost}
                  onClick={() => (cuenta ? navigate(`/cuentas/${cuenta.id}/importar`) : setImportar(true))}
                >
                  Importar CSV
                </button>
                <button
                  type="button"
                  className={f.btnGhost}
                  onClick={exportar}
                  disabled={exportando || total === 0}
                >
                  {exportando ? 'Exportando…' : 'Exportar CSV'}
                </button>
                <button type="button" className={`${f.btn} ${s.anadir}`} onClick={() => setAlta(true)}>
                  + Añadir movimiento
                </button>
              </div>
            </div>

            {estrecha && filtrosLista}

            <div
              ref={zonaRef}
              className={conPosiciones ? undefined : `${s.zona} pantalla-scroll`}
              data-marcados={elegidos.length > 0 || undefined}
            >
              {filas.length === 0 ? (
                <p className={f.empty}>
                  No hay movimientos con estos filtros.{' '}
                  {(fMes || fAnio) && (
                    <button
                      type="button"
                      className={s.enlace}
                      onClick={() =>
                        cambiarFiltro(() => {
                          setFMes('')
                          setFAnio('')
                        })
                      }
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

          {hayPanel && (
            <div ref={colRef} className={enPanel ? s.panel : undefined}>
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
                  />
                )
              )}
            </div>
          )}
        </div>

      </div>

      {alta && <MovimientoModal cuentaId={cuentaId} onClose={() => setAlta(false)} />}
      <Modal open={importar} onClose={() => setImportar(false)} title="¿De qué cuenta es el CSV?">
        <div className={s.elegirCuenta}>
          {cuentas.filter((c) => !c.cerradaEl).map((c) => (
            <button
              key={c.id}
              type="button"
              className={f.btnGhost}
              onClick={() => navigate(`/cuentas/${c.id}/importar`)}
            >
              {c.nombreCuenta}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  )
}
