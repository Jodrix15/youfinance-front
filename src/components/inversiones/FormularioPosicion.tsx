import { useState, type FormEvent } from 'react'
import { fechaCorta } from '@/components/patrimonio/comun'
import CategoriaSelect from '@/components/ui/CategoriaSelect'
import Select from '@/components/ui/Select'
import {
  useActualizarInversion,
  useAsignarCuentaInversion,
  useCategorias,
  useCrearCategoria,
  useCrearInversion,
  usePrecioEncontrado,
  usePreciosAutomaticos,
} from '@/hooks/useFinance'
import { formatCantidad, formatEur, formatPrecio } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { InversionResponse } from '@/types/api'
import { Campo, CampoDinero, CampoTexto, DesdeEfectivo, FECHA_MAL, fechaValida, numerico, useDesdeEfectivo, type Fallo } from './campos'
import { ID_SIN_CUENTA, type Cuenta } from './cartera'
import { nombreActivo, num } from './common'
import c from './Cartera.module.css'
import s from '@/pages/Inversiones.module.css'

/** auto y precio = cantidad × precio, el que llega solo o el escrito; pendiente = a mano porque aún falta la cantidad; valor = no cotiza. */
type Modo = 'auto' | 'precio' | 'pendiente' | 'valor'

const ISIN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/
const SIN_PRECIO = 'No hay precio para ese código. Prueba otro o elige «Precio a mano».'

const texto = (n: number | null | undefined) => (n == null ? '' : String(Number(n)))

interface Props {
  formId: string
  /** Sin ella, es un alta. */
  posicion?: InversionResponse
  cuentas: Cuenta[]
  cuentaInicial?: number
  /** Se abre para completar la cantidad que falta. */
  completar?: boolean
  onGuardada: (p: InversionResponse) => void
  onGuardando: (v: boolean) => void
  onSeparar?: () => void
}

export default function FormularioPosicion({
  formId, posicion: p, cuentas, cuentaInicial, completar, onGuardada, onGuardando, onSeparar,
}: Props) {
  const { data: categorias } = useCategorias()
  const deInversion = (categorias ?? []).filter((c) => c.tipo === 'INVERSION')
  const crear = useCrearInversion()
  const activo = usePreciosAutomaticos().data?.activo
  const actualizar = useActualizarInversion()
  const asignar = useAsignarCuentaInversion()
  const crearCategoria = useCrearCategoria()

  const cuentaDeAntes = p ? (p.cuentaId ?? ID_SIN_CUENTA) : (cuentaInicial ?? cuentas[0]?.id ?? ID_SIN_CUENTA)
  const [nombre, setNombre] = useState(p?.nombre ?? '')
  const [categoria, setCategoria] = useState(p?.categoriaNombre ?? '')
  const [cuentaId, setCuentaId] = useState(cuentaDeAntes)
  const [aportado, setAportado] = useState('')
  const [modo, setModo] = useState<Modo>(
    p?.precioAutomatico || (completar && activo && p?.codigo) ? 'auto'
      : !p || p.cantidad != null || completar ? 'precio' : p.noCotiza ? 'valor' : 'pendiente')
  const [codigo, setCodigo] = useState(p?.codigo ?? '')
  const [cantidad, setCantidad] = useState(texto(p?.cantidad))
  const [precio, setPrecio] = useState(texto(p?.precio))
  const [valor, setValor] = useState(p?.cantidad == null ? texto(p?.capitalTotal) : '')
  const cuenta = cuentas.find((c) => c.id === cuentaId)
  const efectivo = useDesdeEfectivo(!!cuenta && cuenta.efectivo > 0)
  const [fallo, setFallo] = useState<Fallo>(null)

  const isin = codigo.trim().toUpperCase()
  const hallado = usePrecioEncontrado(isin, modo === 'auto' && ISIN.test(isin))
  const sinPrecio = hallado.isError || hallado.data?.motivo === 'NO_DISPONIBLE'
    ? 'Ahora no se puede consultar el precio. Prueba más tarde o elige «Precio a mano».'
    : hallado.data?.motivo === 'OTRA_DIVISA' ? 'Ese ISIN solo está en otra divisa. Elige «Precio a mano».' : SIN_PRECIO

  const [q, pr] = [num(cantidad), modo === 'auto' ? Number(hallado.data?.precio ?? 0) : num(precio)]
  const resultado = q > 0 && pr > 0 ? Math.round(q * pr * 100) / 100 : null
  const conCuenta = cuentaId !== ID_SIN_CUENTA

  function poner<T>(fn: (v: T) => void) {
    return (v: T) => {
      fn(v)
      setFallo(null)
    }
  }

  function valoracion() {
    if (modo === 'auto') {
      const nuevo = !p?.precioAutomatico || isin !== (p.codigo ?? '')
      if (nuevo && !ISIN.test(isin)) return setFallo({ campo: 'pos-codigo', texto: 'Escribe el ISIN completo: 12 letras y números.' })
      if (nuevo && !hallado.isFetching && !(pr > 0)) return setFallo({ campo: 'pos-codigo', texto: sinPrecio })
      if (!(q > 0)) return setFallo({ campo: 'pos-cantidad', texto: 'Escribe la cantidad.' })
      return {
        ...(q !== Number(p?.cantidad ?? NaN) && { cantidad: q }),
        ...(nuevo && { precioAutomatico: true }),
      }
    }
    if (modo === 'precio') {
      if (!(q > 0)) return setFallo({ campo: 'pos-cantidad', texto: 'Escribe la cantidad.' })
      if (!(pr > 0)) return setFallo({ campo: 'pos-precio', texto: 'Escribe el precio de una unidad.' })
      return {
        // El precio de un día no se repite con la fecha de hoy solo por guardar.
        ...(q !== Number(p?.cantidad ?? NaN) && { cantidad: q }),
        ...(pr !== Number(p?.precio ?? NaN) && { precio: pr }),
        ...(p?.precioAutomatico && { precioAutomatico: false }),
      }
    }
    const v = num(valor)
    if (!(v >= 0)) return setFallo({ campo: 'pos-valor', texto: 'Escribe el valor actual.' })
    return {
      ...((!p || p.cantidad != null || v !== Number(p.capitalTotal)) && { valor: v }),
      ...((p?.noCotiza ?? false) !== (modo === 'valor') && { noCotiza: modo === 'valor' }),
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setFallo(null)
    const cat = categoria.trim()
    const a = num(aportado)
    if (!cat) return setFallo({ campo: 'pos-categoria', texto: 'Elige una categoría.' })
    if (!p && !(a > 0)) return setFallo({ campo: 'pos-aportado', texto: 'Escribe lo que has aportado.' })
    const como = valoracion()
    if (!como) return
    const { valor: v, ...resto } = como as { valor?: number; cantidad?: number; precio?: number; noCotiza?: boolean; precioAutomatico?: boolean }
    const descontar = !p && conCuenta && efectivo.descontar
    if (descontar && a > (cuenta?.efectivo ?? 0))
      return setFallo({ campo: 'pos-aportado', texto: `Solo hay ${formatEur(cuenta?.efectivo)} de efectivo en ${cuenta?.nombre}.` })
    if (descontar && !fechaValida(efectivo.fecha)) return setFallo({ campo: 'pos-fecha', texto: FECHA_MAL })

    onGuardando(true)
    try {
      // La categoría se reutiliza si ya existe con ese nombre; si no, se crea.
      const categoriaId = deInversion.find((c) => c.nombre.toLowerCase() === cat.toLowerCase())?.id
        ?? (await crearCategoria.mutateAsync({ nombre: cat, tipo: 'INVERSION' })).id
      if (!p) {
        onGuardada(await crear.mutateAsync({
          categoriaId,
          nombre: nombre.trim() || null,
          capitalAportado: a,
          ...(v != null && { capitalTotal: v }),
          cuentaId: conCuenta ? cuentaId : null,
          desdeEfectivo: descontar,
          ...(descontar && { fecha: efectivo.fecha }),
          ...(codigo.trim() && modo !== 'valor' && { codigo: codigo.trim() }),
          ...resto,
        }))
        notifyOk('Inversión creada')
        return
      }
      const codigoNuevo = modo === 'valor' ? '' : modo === 'auto' ? isin : codigo.trim()
      const cambios = {
        ...(nombre.trim() !== (p.nombre ?? '') && { nombre: nombre.trim() }),
        ...(categoriaId !== p.categoriaId && { categoriaId }),
        ...(codigoNuevo !== (p.codigo ?? '') && { codigo: codigoNuevo }),
        ...(v != null && { valorActual: v }),
        ...resto,
      }
      let nueva = p
      if (Object.keys(cambios).length > 0) nueva = await actualizar.mutateAsync({ id: p.id, ...cambios })
      if (cuentaId !== cuentaDeAntes) nueva = await asignar.mutateAsync({ id: p.id, cuentaId: conCuenta ? cuentaId : null })
      if (nueva !== p) notifyOk('Inversión actualizada')
      onGuardada(nueva)
    } catch (error) {
      notifyError(error)
    } finally {
      onGuardando(false)
    }
  }

  const aMano = p != null && p.cantidad == null
  const campoNombre = (
    <Campo id="pos-nombre" etiqueta={p ? 'Nombre' : 'Activo'} fallo={fallo}>
      <CampoTexto id="pos-nombre" valor={nombre} onValor={poner(setNombre)} fallo={fallo} maxLength={120}
        placeholder={p?.categoriaNombre ?? 'Ej.: MSCI World'} />
    </Campo>
  )
  return (
    <form id={formId} onSubmit={guardar} noValidate>
      {!p && campoNombre}
      {!p && (
        <Campo id="pos-aportado" etiqueta="Capital aportado" fallo={fallo}>
          <CampoDinero id="pos-aportado" valor={aportado} onValor={poner(setAportado)} fallo={fallo} />
        </Campo>
      )}
      <Campo id="pos-modo" etiqueta="Cómo se valora" fallo={fallo}>
        <Select<Modo>
          id="pos-modo"
          ariaLabel="Cómo se valora"
          value={modo}
          onChange={poner(setModo)}
          options={[
            ...(activo || p?.precioAutomatico ? [{ value: 'auto' as const, label: 'Precio automático' }] : []),
            { value: 'precio', label: 'Precio a mano' },
            // Quien ya tiene cantidad no la pierde sin decir que no cotiza.
            ...(p?.cantidad == null ? [{ value: 'pendiente' as const, label: 'Aún no sé la cantidad: escribo el valor' }] : []),
            { value: 'valor', label: 'No cotiza: escribo el valor' },
          ]}
        />
      </Campo>
      {modo !== 'valor' && (
        <Campo id="pos-codigo" etiqueta={modo === 'auto' ? 'ISIN' : 'ISIN o símbolo (opcional)'} fallo={fallo}
          ayuda={modo === 'auto' ? undefined : 'Sirve para identificarlo. El precio lo escribes tú.'}>
          <CampoTexto id="pos-codigo" valor={codigo} onValor={poner(setCodigo)} fallo={fallo} maxLength={20}
            autoComplete="off" spellCheck={false} placeholder={modo === 'auto' ? 'Ej.: IE00…' : undefined} />
        </Campo>
      )}
      {modo === 'auto' && ISIN.test(isin) && fallo?.campo !== 'pos-codigo' && (
        <div className={c.encontrado} role="status">
          {hallado.data?.precio != null ? (
            <>
              Precio encontrado: <b>{formatPrecio(hallado.data.precio)}</b>
              <small>Cierre del {fechaCorta(hallado.data.fecha!)}</small>
            </>
          ) : hallado.isFetching ? 'Buscando el precio…' : sinPrecio}
        </div>
      )}
      {(modo === 'auto' || modo === 'precio') && (
        <Campo id="pos-cantidad" etiqueta="Cantidad" fallo={fallo}
          ayuda={aMano && pr > 0 && p.capitalTotal > 0
            ? `${formatEur(p.capitalTotal)} entre ${formatPrecio(pr)} son unas ${formatCantidad(Math.round((p.capitalTotal / pr) * 1e4) / 1e4)}. Pon la que diga tu bróker.`
            : 'Participaciones, acciones, monedas o gramos.'}>
          <CampoTexto id="pos-cantidad" valor={cantidad} onValor={poner(setCantidad)} fallo={fallo} {...numerico} />
        </Campo>
      )}
      {modo === 'precio' && (
        <Campo id="pos-precio" etiqueta="Precio de una unidad" fallo={fallo}>
          <CampoDinero id="pos-precio" valor={precio} onValor={poner(setPrecio)} fallo={fallo} />
        </Campo>
      )}
      {(modo === 'auto' || modo === 'precio') && resultado != null && resultado !== Number(p?.capitalTotal) && (
        <p className={s.hint} style={{ margin: '0 0 12px' }} aria-live="polite">
          Valdrá <b>{formatEur(resultado)}</b>{p && `. Ahora pone ${formatEur(p.capitalTotal)}`}.
        </p>
      )}
      {(modo === 'valor' || modo === 'pendiente') && (
        <Campo id="pos-valor" etiqueta="Valor actual" fallo={fallo}>
          <CampoDinero id="pos-valor" valor={valor} onValor={poner(setValor)} fallo={fallo} />
        </Campo>
      )}
      {p && campoNombre}
      <Campo id="pos-cuenta" etiqueta="Cuenta" fallo={fallo} ayuda={p && cuentaId !== cuentaDeAntes ? 'Cambiar de cuenta no mueve dinero.' : undefined}>
        <Select
          id="pos-cuenta"
          ariaLabel="Cuenta"
          value={String(cuentaId)}
          onChange={(v) => {
            setCuentaId(Number(v))
            efectivo.setDescontar((cuentas.find((c) => c.id === Number(v))?.efectivo ?? 0) > 0)
            setFallo(null)
          }}
          options={[
            ...cuentas.filter((c) => c.id !== ID_SIN_CUENTA).map((c) => ({ value: String(c.id), label: c.nombre })),
            { value: String(ID_SIN_CUENTA), label: 'Sin cuenta' },
          ]}
        />
      </Campo>
      <Campo id="pos-categoria" etiqueta="Categoría" fallo={fallo}>
        <CategoriaSelect value={categoria} categorias={deInversion} invalid={fallo?.campo === 'pos-categoria'} onChange={poner(setCategoria)} />
      </Campo>
      {!p && conCuenta && cuenta && (
        <>
          <DesdeEfectivo cuenta={cuenta.nombre} disponible={cuenta.efectivo} {...efectivo} />
          {efectivo.descontar && (
            <Campo id="pos-fecha" etiqueta="Fecha de la aportación" fallo={fallo}>
              <CampoTexto id="pos-fecha" type="date" valor={efectivo.fecha} onValor={poner(efectivo.setFecha)} fallo={fallo} />
            </Campo>
          )}
        </>
      )}
      {p && onSeparar && p.capitalTotal > 0 && cuentas.some((c) => c.id !== ID_SIN_CUENTA) && (
        <button type="button" className={s.linkBtn} onClick={onSeparar} style={{ marginBottom: 12 }}>
          Repartir {nombreActivo(p)} entre varias cuentas{p.cantidad == null && ' o activos'}…
        </button>
      )}
    </form>
  )
}
