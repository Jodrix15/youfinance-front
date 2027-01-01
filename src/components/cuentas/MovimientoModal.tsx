import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  useActualizarTransaccion,
  useCategorias,
  useCrearCategoria,
  useCrearTransaccion,
  useCuentas,
  useHuchas,
} from '@/hooks/useFinance'
import Modal from '@/components/ui/Modal'
import PanelLateral from '@/components/ui/PanelLateral'
import Select from '@/components/ui/Select'
import MoneyInput from '@/components/ui/MoneyInput'
import CategoriaSelect from '@/components/ui/CategoriaSelect'
import { notifyOk, notifyError } from '@/lib/notify'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { FAMILIA_OPTIONS } from '@/lib/familias'
import { guardarUltimaCuenta, leerUltimaCuenta } from '@/lib/ultimaCuenta'
import type { Movimiento, OrigenIngreso, TipoMovimiento, TransaccionResponse } from '@/types/api'
import EnlaceRecurrente from './EnlaceRecurrente'
import { TIPO_LABEL, TIPOS } from './tiposMovimiento'
import PartirModal from './PartirModal'
import { useBorrarConAviso } from './useBorrarConAviso'
import EnPrestamos from '@/components/deudas/EnPrestamos'
import FilasPersonas from '@/components/deudas/FilasPersonas'
import RepartirModal from '@/components/deudas/RepartirModal'
import { leerPersonas, personaVacia, type Persona } from '@/components/deudas/prestamos'
import s from '@/pages/Movimientos.module.css'
import d from '@/components/deudas/Deudas.module.css'

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

/** Id del formulario del modal: permite que el botón de guardar viva en el footer. */
const FORM_ID = 'form-movimiento'

interface Props {
  /** Cuenta del movimiento al editar; al añadir, la que sale elegida. */
  cuentaId?: number
  /** Movimiento que se edita. Sin él, es un alta. */
  movimiento?: Movimiento
  /** Se abre al lado de la lista en vez de encima. */
  enPanel?: boolean
  /** Se ha tocado algún campo y está sin guardar. */
  onSucio?: () => void
  onClose: () => void
  /** Con él, guardar no cierra: se sigue con el panel abierto. */
  onGuardado?: (guardado: TransaccionResponse) => void
  onAnterior?: () => void
  onSiguiente?: () => void
}

/** Alta y edición de un movimiento. Se monta al abrirse y se desmonta al cerrar. */
export default function MovimientoModal({ cuentaId, movimiento, enPanel, onSucio, onClose, onGuardado, onAnterior, onSiguiente }: Props) {
  const { data: categorias } = useCategorias()
  const { data: todas } = useCuentas()
  // Una cuenta cerrada no admite movimientos; solo se ve si el que se edita es suyo.
  const cuentas = useMemo(
    () => todas?.filter((c) => !c.cerradaEl || c.id === movimiento?.cuentaId || c.id === movimiento?.cuentaContrapartidaId),
    [todas, movimiento],
  )
  const { data: enHuchas } = useHuchas()
  const crear = useCrearTransaccion()
  const actualizar = useActualizarTransaccion()
  const { borrar, borrando } = useBorrarConAviso()
  const crearCategoria = useCrearCategoria()

  const [ultimaCuenta] = useState(leerUltimaCuenta)
  const [form, setForm] = useState({
    cuentaId: movimiento?.cuentaId ?? cuentaId ?? null,
    // null = el primero que admita la cuenta.
    tipo: movimiento?.tipoMovimiento ?? (null as TipoMovimiento | null),
    catName: movimiento?.categoriaNombre ?? '',
    importe: movimiento?.importe != null ? String(Math.abs(movimiento.importe)) : '',
    descripcion: movimiento?.descripcion ?? '',
    fecha: movimiento?.fechaTransaccion ?? hoyISO(),
    origen: 'ACTIVO' as OrigenIngreso,
    // Hucha con la que se paga un gasto; '0' = con lo libre.
    huchaId: String(movimiento?.huchaId ?? 0),
    // Solo transferencias: la otra cuenta del traspaso.
    cuentaDestino:
      movimiento?.cuentaContrapartidaId != null ? String(movimiento.cuentaContrapartidaId) : '',
  })
  const [partiendo, setPartiendo] = useState(false)
  const sePuedePartir =
    movimiento?.tipoMovimiento === 'GASTO' || movimiento?.tipoMovimiento === 'INGRESO'
  const enPrestamo = !!movimiento?.deben?.length || !!movimiento?.devolucionDe
  const [repartiendo, setRepartiendo] = useState(false)
  // Al añadir un gasto: quién debe una parte. null = nadie.
  const [personas, setPersonas] = useState<Persona[] | null>(null)
  // Si el apunte que se edita es el que recibe el dinero (importe positivo). Se
  // conserva su papel para que editar desde el lado receptor no invierta el
  // sentido de la transferencia sin avisar.
  const entrada =
    movimiento?.tipoMovimiento === 'TRANSFERENCIA' && Number(movimiento.importe) > 0

  const [err, setErr] = useState<{ field: string; msg: string } | null>(null)
  // Hay cambios sin guardar: al partir o enlazar se recarga el movimiento y se perderían.
  const [tocado, setTocado] = useState(false)
  const fieldErr = (f: string) =>
    err?.field === f ? <div className={s.fieldError}>{err.msg}</div> : null

  const cuenta = useMemo(() => {
    const buscar = (id: number | null) => (cuentas ?? []).find((c) => c.id === id)
    if (form.cuentaId != null) return buscar(form.cuentaId)
    return (
      buscar(ultimaCuenta) ?? (cuentas ?? []).find((c) => c.tipo !== 'INVERSION') ?? cuentas?.[0]
    )
  }, [cuentas, form.cuentaId, ultimaCuenta])
  const esInversion = cuenta?.tipo === 'INVERSION'

  // En cuentas de inversión solo ingresos y transferencias: el "gasto" ahí es
  // aportar a una posición (se hace desde Posiciones). Al editar un apunte
  // antiguo de otro tipo se mantiene su tipo en la lista para no perderlo.
  const tiposBase: TipoMovimiento[] = esInversion ? ['INGRESO', 'TRANSFERENCIA'] : TIPOS
  const cambiaDeCuenta = !!movimiento && cuenta?.id !== movimiento.cuentaId
  const tipoOptions =
    movimiento && !cambiaDeCuenta && !tiposBase.includes(movimiento.tipoMovimiento)
      ? [...tiposBase, movimiento.tipoMovimiento]
      : tiposBase
  const tipo = form.tipo && tipoOptions.includes(form.tipo) ? form.tipo : tipoOptions[0]

  // Si el nombre tecleado no coincide con ninguna categoría existente del tipo,
  // al guardar se creará una nueva; solo entonces hace falta pedir la familia.
  const categoriaEsNueva = useMemo(() => {
    const n = form.catName.trim().toLowerCase()
    return n !== '' && !(categorias ?? []).some((c) => c.tipo === tipo && c.nombre.toLowerCase() === n)
  }, [categorias, form.catName, tipo])

  // En una cuenta de inversión los ingresos (intereses, dividendos…) son
  // siempre de la familia Inversión: solo se ofrecen esas categorías y las
  // nuevas se crean con esa familia.
  const ingresoDeInversion = esInversion && tipo === 'INGRESO'

  const catsDelTipo = useMemo(
    () =>
      (categorias ?? []).filter(
        (c) => c.tipo === tipo && (!ingresoDeInversion || c.origenIngreso === 'INVERSION'),
      ),
    [categorias, tipo, ingresoDeInversion],
  )

  const esTransferencia = tipo === 'TRANSFERENCIA'
  // Las que usan toda la cuenta ya bajan solas. La que tiene puesta sale aunque esté archivada.
  const huchas = (enHuchas?.huchas ?? [])
    .filter((h) => h.cuentaId === cuenta?.id && !h.todaLaCuenta && (!h.archivadaEl || h.id === movimiento?.huchaId))
  const pagable = tipo === 'GASTO' && huchas.length > 0
  const cambiaHucha = form.huchaId !== String(movimiento?.huchaId ?? 0) || cambiaDeCuenta
  // Aportación o venta: la crea su posición, así que no cambia de cuenta.
  const deInversion = movimiento?.tipoMovimiento === 'INVERSION'
  // Una transferencia necesita otra cuenta: no tiene sentido traspasar a la misma.
  const otrasCuentas = useMemo(
    () => (cuentas ?? []).filter((c) => c.id !== cuenta?.id),
    [cuentas, cuenta?.id],
  )
  const labelOtraCuenta = entrada ? 'Cuenta de origen' : 'Cuenta de destino'

  function set(cambios: Partial<typeof form>) {
    setForm((f) => ({ ...f, ...cambios }))
    setErr(null)
    setTocado(true)
    onSucio?.()
  }

  function cambiarCuenta(id: string) {
    const nueva = (cuentas ?? []).find((c) => String(c.id) === id)
    if (!nueva) return
    set({
      cuentaId: nueva.id,
      // Las categorías que se ofrecen dependen del tipo de cuenta.
      catName: nueva.tipo === cuenta?.tipo ? form.catName : '',
      cuentaDestino: form.cuentaDestino === id ? '' : form.cuentaDestino,
      // Una hucha solo paga gastos de su cuenta.
      huchaId: '0',
    })
  }

  async function handleDelete() {
    if (movimiento && (await borrar([movimiento]))) onClose()
  }

  async function resolverCategoriaId(name: string): Promise<number> {
    const existing = catsDelTipo.find((c) => c.nombre.toLowerCase() === name.trim().toLowerCase())
    if (existing) return existing.id
    // Una categoría de ingreso sin familia la rechaza el backend.
    const created = await crearCategoria.mutateAsync({
      nombre: name.trim(),
      tipo,
      origenIngreso:
        tipo !== 'INGRESO' ? undefined : ingresoDeInversion ? 'INVERSION' : form.origen,
    })
    return created.id
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cuenta || saving) return
    setErr(null)
    const importe = num(form.importe)
    const catName = form.catName.trim()
    const destinoId = Number(form.cuentaDestino)

    if (Number.isNaN(importe) || importe <= 0)
      return setErr({ field: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (!form.fecha) return setErr({ field: 'fecha', msg: 'Indica la fecha.' })
    if (esTransferencia) {
      if (!form.cuentaDestino || Number.isNaN(destinoId))
        return setErr({ field: 'cuentaDestino', msg: `Elige la ${labelOtraCuenta.toLowerCase()}.` })
      if (destinoId === cuenta.id)
        return setErr({ field: 'cuentaDestino', msg: 'Tiene que ser una cuenta distinta a esta.' })
    } else if (!catName && !(movimiento && movimiento.categoriaId == null && tipo === movimiento.tipoMovimiento)) {
      return setErr({ field: 'catName', msg: 'Indica una categoría.' })
    } else if (ingresoDeInversion) {
      // Una categoría de ingreso de otra familia con ese nombre no se puede reutilizar aquí.
      const otraFamilia = (categorias ?? []).find(
        (c) =>
          c.tipo === 'INGRESO' &&
          c.origenIngreso !== 'INVERSION' &&
          c.nombre.toLowerCase() === catName.toLowerCase(),
      )
      if (otraFamilia)
        return setErr({
          field: 'catName',
          msg: `«${otraFamilia.nombre}» no es de la familia Inversión. En una cuenta de inversión usa una categoría de Inversión o crea una nueva.`,
        })
    }

    let deben
    if (!movimiento && tipo === 'GASTO' && personas) {
      const r = leerPersonas(personas, importe)
      if ('error' in r) return setErr({ field: 'personas', msg: r.error })
      deben = r.deben
    }

    try {
      const base = { importe, descripcion: form.descripcion.trim() || undefined, fecha: form.fecha }
      // Una transferencia no lleva categoría: no es ni ingreso ni gasto.
      const dto = esTransferencia
        ? { tipoMovimiento: tipo, cuentaDestinoId: destinoId, ...base }
        : { tipoMovimiento: tipo, categoriaId: catName ? await resolverCategoriaId(catName) : undefined, deben, huchaId: pagable && cambiaHucha ? Number(form.huchaId) : undefined, ...base }
      if (movimiento) {
        const guardado = await actualizar.mutateAsync({
          cuentaId: movimiento.cuentaId ?? cuenta.id,
          id: movimiento.id,
          cuentaNuevaId: cambiaDeCuenta ? cuenta.id : undefined,
          ...dto,
        })
        // Con el panel abierto, abajo a la derecha taparía «Guardar cambios».
        notifyOk('Movimiento actualizado', onGuardado && 'bottom-center')
        setTocado(false)
        if (onGuardado) return onGuardado(guardado)
      } else {
        await crear.mutateAsync({ cuentaId: cuenta.id, ...dto })
        if (!esInversion) guardarUltimaCuenta(cuenta.id)
        notifyOk(`Movimiento añadido en ${cuenta.nombreCuenta}`)
      }
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }

  const saving = crear.isPending || actualizar.isPending || crearCategoria.isPending || borrando

  const campoFecha = (
    <div className={s.field}>
      <label>Fecha</label>
      <input
        type="date"
        aria-label="Fecha"
        value={form.fecha}
        aria-invalid={err?.field === 'fecha'}
        onChange={(e) => set({ fecha: e.target.value })}
      />
      {fieldErr('fecha')}
    </div>
  )

  const campoCuenta = (
    <div className={s.field}>
      <label>{!esTransferencia ? 'Cuenta' : entrada ? 'Cuenta de destino' : 'Cuenta de origen'}</label>
      <Select
        value={cuenta ? String(cuenta.id) : ''}
        options={(cuentas ?? []).map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
        onChange={cambiarCuenta}
        placeholder="Cargando…"
        ariaLabel="Cuenta"
        disabled={deInversion}
      />
    </div>
  )

  const sinCuentas = cuentas?.length === 0
  const Contenedor = enPanel ? PanelLateral : Modal

  const partir = movimiento && partiendo && (
    <PartirModal movimiento={movimiento} onClose={() => setPartiendo(false)} onPartido={onClose} />
  )
  // En ventana, una sustituye a la otra: dos a la vez se cerrarían juntas con Escape.
  if (partir && !enPanel) return partir
  const repartir = movimiento && repartiendo && (
    <RepartirModal movimiento={movimiento} onClose={() => setRepartiendo(false)} />
  )
  if (repartir && !enPanel) return repartir

  return (
    <>
    <Contenedor
      open
      onClose={onClose}
      maxWidth={560}
      title={movimiento ? 'Detalle del movimiento' : 'Nuevo movimiento'}
      footer={
        <>
          {movimiento && (
            <button
              type="button"
              className="btn-ghost btn-ghost-danger"
              style={{ marginRight: 'auto' }}
              onClick={handleDelete}
              disabled={saving}
            >
              Eliminar
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          {!sinCuentas && (
            <button className={s.btn} type="submit" form={FORM_ID} disabled={saving || !cuenta}>
              {saving ? 'Guardando…' : movimiento ? 'Guardar cambios' : 'Añadir movimiento'}
            </button>
          )}
        </>
      }
    >
      {sinCuentas ? (
        <p>
          Antes de apuntar un movimiento necesitas una cuenta.{' '}
          <Link to="/cuentas" onClick={onClose}>
            Crear una cuenta
          </Link>
        </p>
      ) : (
        <>
        {movimiento && (onAnterior || onSiguiente) && (
          <div className={s.pasar}>
            <button type="button" className="icon-btn" title="Anterior" aria-label="Movimiento anterior" disabled={!onAnterior} onClick={onAnterior}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.3 2.9 8.4a.6.6 0 0 0 .9.9L7.4 5.7v7a.6.6 0 0 0 1.2 0v-7l3.6 3.6a.6.6 0 0 0 .9-.9z" /></svg>
            </button>
            <button type="button" className="icon-btn" title="Siguiente" aria-label="Movimiento siguiente" disabled={!onSiguiente} onClick={onSiguiente}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 12.7 5.1-5.1a.6.6 0 0 0-.9-.9l-3.6 3.6v-7a.6.6 0 0 0-1.2 0v7L3.8 6.7a.6.6 0 0 0-.9.9z" /></svg>
            </button>
          </div>
        )}
        <form id={FORM_ID} onSubmit={submit} noValidate>
          <div className={s.row}>
            <div className={s.field}>
              <label>Importe</label>
              <MoneyInput
                step="0.01"
                min="0"
                placeholder="0,00"
                aria-label="Importe"
                // Al añadir se empieza a teclear directamente. Al editar no, para
                // que en el móvil no salte el teclado solo por mirar.
                data-autofocus={movimiento ? undefined : true}
                value={form.importe}
                aria-invalid={err?.field === 'importe'}
                onChange={(e) => set({ importe: e.target.value })}
              />
              {fieldErr('importe')}
            </div>
            <div className={s.field}>
              <label>Tipo</label>
              <Select
                value={tipo}
                options={tipoOptions.map((t) => ({ value: t, label: TIPO_LABEL[t] }))}
                onChange={(v) => set({ tipo: v, catName: '' })}
                ariaLabel="Tipo"
              />
            </div>
          </div>
          <div className={s.row}>
            {esTransferencia && campoCuenta}
            <div className={s.field}>
              {esTransferencia ? (
                <>
                  <label>{labelOtraCuenta}</label>
                  <Select
                    value={form.cuentaDestino}
                    options={[
                      { value: '', label: 'Elige una cuenta…' },
                      ...otrasCuentas.map((c) => ({ value: String(c.id), label: c.nombreCuenta })),
                    ]}
                    onChange={(v) => set({ cuentaDestino: v })}
                    ariaLabel={labelOtraCuenta}
                  />
                  {fieldErr('cuentaDestino')}
                </>
              ) : (
                <>
                  <label>Categoría</label>
                  <CategoriaSelect
                    value={form.catName}
                    categorias={catsDelTipo}
                    invalid={err?.field === 'catName'}
                    onChange={(v) => set({ catName: v })}
                  />
                  {fieldErr('catName')}
                </>
              )}
            </div>
            {!esTransferencia && campoCuenta}
          </div>
          {esTransferencia && cuentas && otrasCuentas.length === 0 && (
            <p className={s.hint} style={{ color: 'var(--down)' }}>
              Necesitas al menos otra cuenta para poder hacer una transferencia.
            </p>
          )}
          {pagable && (
            <div className={s.field}>
              <label>Pagado con</label>
              <Select
                value={form.huchaId}
                options={[
                  { value: '0', label: 'Dinero libre' },
                  ...huchas.map((h) => ({ value: String(h.id), label: `Hucha ${h.nombre} (${formatEur(Number(h.disponible))})` })),
                ]}
                onChange={(v) => set({ huchaId: v })}
                ariaLabel="Pagado con"
              />
              <p className={s.hint} style={{ marginBlock: '6px 12px' }}>
                Con una hucha baja la hucha y no lo libre. Si en el banco ya sacaste el dinero de ella, déjalo en «Dinero libre».
              </p>
            </div>
          )}
          {tipo === 'INGRESO' && categoriaEsNueva && !ingresoDeInversion && (
            <div className={s.row}>
              <div className={s.field}>
                <label>Familia del ingreso</label>
                <Select
                  value={form.origen}
                  options={FAMILIA_OPTIONS}
                  onChange={(v) => set({ origen: v })}
                  ariaLabel="Familia del ingreso"
                />
                <small style={{ color: 'var(--tx3)', fontSize: 11 }}>
                  «{form.catName.trim()}» es una categoría nueva y necesita familia.
                </small>
              </div>
            </div>
          )}
          <div className={s.row}>
            {campoFecha}
            <div className={s.field}>
              <label>Descripción</label>
              <input
                type="text"
                placeholder="Opcional"
                aria-label="Descripción"
                value={form.descripcion}
                onChange={(e) => set({ descripcion: e.target.value })}
              />
            </div>
          </div>
          {!movimiento && tipo === 'GASTO' && (
            <>
              <label className={d.opcion}>
                <input type="checkbox" checked={!!personas} onChange={(e) => { setPersonas(e.target.checked ? [personaVacia()] : null); set({}) }} />
                <span>Me deben una parte<small>Para cuando pagas por otros o prestas dinero</small></span>
              </label>
              {personas && (
                <FilasPersonas
                  personas={personas}
                  total={num(form.importe) || 0}
                  error={err?.field === 'personas' ? err.msg : null}
                  onChange={(p) => { setPersonas(p); set({}) }}
                />
              )}
            </>
          )}
          {sePuedePartir && (
            <button
              type="button"
              className={s.btnGhost}
              disabled={tocado || enPrestamo}
              title={enPrestamo ? 'Está en «Me deben»: quítalo antes de allí' : tocado ? 'Guarda antes los cambios' : undefined}
              onClick={() => setPartiendo(true)}
            >
              Partir en varias categorías
            </button>
          )}
          {deInversion && (
            <p className={s.hint}>
              Es una aportación o una venta de una posición. Cambiar aquí el importe mueve el
              efectivo de la cuenta, pero no el valor de la posición, que se edita desde sus
              posiciones. Tampoco se puede pasar a otra cuenta.
            </p>
          )}
          {esTransferencia && (
            <p className={s.hint}>
              Una transferencia no cuenta como ingreso ni como gasto: solo mueve saldo entre tus
              cuentas. Se registra en las dos, y al editarla o borrarla se actualizan ambas.
            </p>
          )}
        </form>
        {movimiento?.tipoMovimiento === 'GASTO' && <EnlaceRecurrente movimiento={movimiento} bloqueado={tocado} />}
        {movimiento && sePuedePartir && !esInversion && (
          <EnPrestamos movimiento={movimiento} bloqueado={tocado} onRepartir={() => setRepartiendo(true)} />
        )}
        </>
      )}
    </Contenedor>
    {partir}
    {repartir}
    </>
  )
}
