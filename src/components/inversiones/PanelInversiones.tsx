import { useId, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import CambioTexto from '@/components/patrimonio/CambioTexto'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { cambio, fechaCorta } from '@/components/patrimonio/comun'
import PanelLateral from '@/components/ui/PanelLateral'
import { useCuentas, usePatrimonioEvolucion, usePreciosInversion, useTransacciones } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatCantidad, formatEur, formatPct, formatPrecio } from '@/lib/format'
import type {
  CuentaInversionResponse,
  InversionResponse,
  RangoPatrimonio,
  TransaccionResponse,
  VariacionesInversion,
} from '@/types/api'
import CuentaInversionModal from './CuentaInversionModal'
import FormularioClasificacion from './FormularioClasificacion'
import FormularioOperacion, { FormularioSacar } from './FormularioOperacion'
import FormularioPosicion from './FormularioPosicion'
import FormularioValor from './FormularioValor'
import { RepartirInversionModal } from './RepartirInversionModal'
import Variacion from './Variacion'
import { DIVISAS, resumir, SECTORES, ZONAS } from './clasificacion'
import { detallePosicion, faltaCantidad, PERIODOS, type Cuenta } from './cartera'
import { nombreActivo, plataformaLabel } from './common'
import { useBorrarPosicion } from './useBorrarPosicion'
import s from './Cartera.module.css'

/** Lo que enseña el panel. `de` es a lo que se vuelve con la flecha. */
export type Vista = (
  // `completar`: se abre para poner la cantidad que falta.
  | { tipo: 'editar'; id: number; completar?: boolean }
  | { tipo: 'posicion' | 'valor' | 'datos' | 'comprar' | 'vender'; id: number }
  | { tipo: 'cuenta' | 'sacar'; id: number }
  | { tipo: 'nueva'; id?: number }
  | { tipo: 'faltan' | 'anadir' }
) & { de?: Vista }

interface Props {
  vista: Vista
  posiciones: InversionResponse[]
  cuentas: Cuenta[]
  detalleCuentas: CuentaInversionResponse[]
  /** De toda la cartera, sin filtro. */
  total: number
  periodo: RangoPatrimonio
  variaciones?: VariacionesInversion
  /** null cierra el panel. `guardado` = no queda nada escrito que se pueda perder. */
  onIr: (v: Vista | null, guardado?: boolean) => void
  onNuevaCuenta: () => void
}

const Dato = ({ nombre, nota, children }: { nombre: string; nota?: string; children: ReactNode }) => (
  <div className={s.dato}>
    <span>{nombre}</span>
    <b>{children}{nota && <small>{nota}</small>}</b>
  </div>
)

const Partes = ({ de }: { de: ReturnType<typeof resumir> }) =>
  de ? <>{de.mayor}{de.mas > 0 && <small>y {de.mas} más</small>}</> : <>—</>

const Plusvalia = ({ valor, pct }: { valor: number; pct: number | null }) => (
  <span style={{ color: colorCifra('signo', valor) }}>
    {valor > 0 && '+'}{formatEur(valor)} ({valor > 0 && '+'}{formatPct(pct ?? 0)})
  </span>
)

function tituloMovimiento(t: TransaccionResponse) {
  if (t.tipoMovimiento === 'TRANSFERENCIA')
    return `Transferencia ${t.importe < 0 ? 'a' : 'desde'} ${t.cuentaContrapartidaNombre ?? 'otra cuenta'}`
  return t.descripcion || t.categoriaNombre || 'Movimiento'
}

export default function PanelInversiones(props: Props) {
  const { vista, posiciones, cuentas, detalleCuentas, onIr } = props
  const formId = useId()
  const [guardando, setGuardando] = useState(false)
  const [separando, setSeparando] = useState<InversionResponse | null>(null)
  const { borrar, isPending: borrando } = useBorrarPosicion()

  const cerrar = () => onIr(null)
  const volver = vista.de && (() => onIr(vista.de!))
  const ir = (v: Vista) => onIr({ ...v, de: vista })
  const marco = { open: true, onClose: cerrar, onBack: volver }
  const pieFormulario = (texto: string) => (
    <>
      <button type="button" className="btn-ghost" disabled={guardando} onClick={() => onIr(vista.de ?? null)}>Cancelar</button>
      <button type="submit" form={formId} className={s.boton} disabled={guardando}>{guardando ? 'Guardando…' : texto}</button>
    </>
  )

  if (vista.tipo === 'anadir')
    return (
      <PanelLateral {...marco} title="Añadir">
        <button type="button" className={s.enlaceFila} onClick={() => ir({ tipo: 'nueva' })}>
          <span><b>Posición</b><small>Un fondo, una acción, una cripto, un préstamo</small></span><span aria-hidden="true">›</span>
        </button>
        <button type="button" className={s.enlaceFila} onClick={props.onNuevaCuenta}>
          <span><b>Cuenta de inversión</b><small>Broker, fondos, P2P, roboadvisor, cripto</small></span><span aria-hidden="true">›</span>
        </button>
      </PanelLateral>
    )

  if (vista.tipo === 'nueva')
    return (
      <PanelLateral {...marco} title="Nueva posición" footer={pieFormulario('Añadir')}>
        <FormularioPosicion formId={formId} cuentas={cuentas} cuentaInicial={vista.tipo === 'nueva' ? vista.id : undefined} onGuardando={setGuardando}
          onGuardada={(p) => onIr({ tipo: 'posicion', id: p.id }, true)} />
      </PanelLateral>
    )

  if (vista.tipo === 'faltan') {
    const lista = posiciones.filter(faltaCantidad)
    return (
      <PanelLateral {...marco} title="Completar cantidades">
        <p className={s.nota}>
          Con la cantidad y el precio, el valor se calcula solo. Hazlas cuando quieras: las que falten siguen como hasta ahora.
        </p>
        {lista.length === 0 && <p>Ya están todas.</p>}
        {lista.map((p) => (
          <button key={p.id} type="button" className={s.enlaceFila} onClick={() => ir({ tipo: 'editar', id: p.id, completar: true })}>
            <span><b>{nombreActivo(p)}</b><small>{p.cuentaNombre ?? 'Sin cuenta'} · {formatEur(p.capitalTotal)}</small></span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </PanelLateral>
    )
  }

  if (vista.tipo === 'cuenta' || vista.tipo === 'sacar') {
    const cuenta = detalleCuentas.find((c) => c.id === vista.id)
    if (!cuenta) return <PanelLateral {...marco} title="Cuenta"><p>Esta cuenta ya no está.</p></PanelLateral>
    if (vista.tipo === 'sacar')
      return (
        <PanelLateral {...marco} title={`Sacar dinero de ${cuenta.nombre}`} footer={pieFormulario('Sacar')}>
          <FormularioSacar formId={formId} cuenta={cuenta} onGuardando={setGuardando} onHecho={() => onIr({ tipo: 'cuenta', id: cuenta.id }, true)} />
        </PanelLateral>
      )
    return <DetalleCuenta key={cuenta.id} {...props} marco={marco} cuenta={cuenta} ir={ir} />
  }

  const p = posiciones.find((x) => 'id' in vista && x.id === vista.id)
  if (!p) return <PanelLateral {...marco} title="Posición"><p>Esta posición ya no está.</p></PanelLateral>
  const nombre = nombreActivo(p)
  const conCantidad = p.cantidad != null
  const cuenta = cuentas.find((c) => c.id === p.cuentaId)

  if (vista.tipo === 'editar')
    return (
      <>
        <PanelLateral {...marco} title={nombre} footer={pieFormulario('Guardar')}>
          <FormularioPosicion
            formId={formId}
            posicion={p}
            cuentas={cuentas}
            completar={vista.completar}
            onGuardando={setGuardando}
            onGuardada={(nueva) => {
              const quedan = posiciones.some((x) => x.id !== p.id && faltaCantidad(x))
              onIr(vista.de?.tipo === 'faltan' && quedan ? vista.de : { tipo: 'posicion', id: nueva.id }, true)
            }}
            onSeparar={() => setSeparando(p)}
          />
        </PanelLateral>
        <RepartirInversionModal inversion={separando} onClose={() => { setSeparando(null); cerrar() }} />
      </>
    )

  if (vista.tipo === 'valor')
    return (
      <PanelLateral {...marco} title={nombre} footer={pieFormulario('Guardar')}>
        <FormularioValor formId={formId} posicion={p} onGuardando={setGuardando}
          onGuardada={(nueva) => onIr({ tipo: 'posicion', id: nueva.id }, true)} />
      </PanelLateral>
    )

  if (vista.tipo === 'datos')
    return (
      <PanelLateral {...marco} title={nombre} footer={pieFormulario('Guardar')}>
        <FormularioClasificacion formId={formId} posicion={p} onGuardando={setGuardando}
          onGuardada={(nueva) => onIr({ tipo: 'posicion', id: nueva.id }, true)} />
      </PanelLateral>
    )

  if (vista.tipo === 'comprar' || vista.tipo === 'vender') {
    const compra = vista.tipo === 'comprar'
    const accion = compra ? (conCantidad ? 'Comprar' : 'Aportar') : conCantidad ? 'Vender' : 'Retirar'
    return (
      <PanelLateral {...marco} title={`${accion}: ${nombre}`} footer={pieFormulario(accion)}>
        <FormularioOperacion
          key={vista.tipo}
          formId={formId}
          tipo={compra ? 'COMPRA' : 'VENTA'}
          posicion={p}
          cuenta={cuenta}
          onGuardando={setGuardando}
          onHecha={(queda) => onIr(queda ? { tipo: 'posicion', id: p.id } : null, true)}
        />
      </PanelLateral>
    )
  }

  return (
    <PanelLateral
      {...marco}
      title="Detalle de la posición"
      footer={
        <>
          <button
            type="button"
            className={`btn-ghost btn-ghost-danger ${s.izquierda}`}
            disabled={borrando}
            onClick={async () => { if (await borrar(p)) cerrar() }}
          >
            Eliminar
          </button>
          <button type="button" className="btn-ghost" onClick={() => ir({ tipo: 'editar', id: p.id })}>Editar</button>
        </>
      }
    >
      <DetallePosicion {...props} posicion={p} ir={ir} />
    </PanelLateral>
  )
}

function DetallePosicion({ posicion: p, total, periodo, variaciones, ir }: Props & { posicion: InversionResponse; ir: (v: Vista) => void }) {
  const conCantidad = p.cantidad != null
  const { data: historial } = usePreciosInversion(p.id, periodo, conCantidad)
  const variacion = variaciones?.posiciones.find((v) => v.inversionId === p.id)
  const largo = PERIODOS.find((x) => x.value === periodo)!.largo.toLowerCase()
  // Un punto suelto no dice nada: el gráfico sale cuando hay dos precios.
    return (
    <>
      <div className={s.centro}>
        <b>{nombreActivo(p)}</b>
        <small>{detallePosicion(p)}</small>
        <div className={s.grande}>{formatEur(p.capitalTotal)}</div>
        {variacion && (
          <span>
            <Variacion valor={variacion.porcentaje} />{' '}
            <small>{variacion.desde > variaciones!.inicio ? `desde el ${fechaCorta(variacion.desde)}` : largo}</small>
          </span>
        )}
      </div>
      {variacion && historial?.precios.some((x) => x != null) && (
        <div className={s.minilienzo}>
          <GraficoEvolucion
            fechas={historial.fechas}
            series={[{ nombre: 'Precio', valores: historial.precios, color: p.categoriaColor ?? '#2f81f7', area: true }]}
          />
        </div>
      )}
      <div className={s.acciones}>
        <button type="button" className={s.boton} onClick={() => ir({ tipo: 'comprar', id: p.id })}>{conCantidad ? 'Comprar' : 'Aportar'}</button>
        <button type="button" className={s.suave} onClick={() => ir({ tipo: 'vender', id: p.id })}>{conCantidad ? 'Vender' : 'Retirar'}</button>
        {!p.precioAutomatico && (
          <button type="button" className={`${s.suave} ${s.entera}`} onClick={() => ir({ tipo: 'valor', id: p.id })}>Cambiar valor actual</button>
        )}
      </div>
      {faltaCantidad(p) && (
        <Dato nombre="Cantidad">
          <button type="button" className={s.enlace} onClick={() => ir({ tipo: 'editar', id: p.id, completar: true })}>Añadir cantidad</button>
        </Dato>
      )}
      {conCantidad && (
        <>
          <Dato nombre="Precio" nota={p.precioFecha ? `${p.precioAutomatico ? 'Automático · cierre del' : 'A mano ·'} ${fechaCorta(p.precioFecha)}` : undefined}>{formatPrecio(p.precio)}</Dato>
          <Dato nombre="Cantidad">{formatCantidad(p.cantidad)}</Dato>
          <Dato nombre="Precio medio de compra">{formatPrecio(p.precioMedio)}</Dato>
        </>
      )}
      <Dato nombre="Capital aportado">{formatEur(p.capitalAportado)}</Dato>
      <Dato nombre="Plusvalía"><Plusvalia valor={p.plusvalia} pct={p.porcentajePlusvalia} /></Dato>
      <Dato nombre="Peso en la cartera">{total > 0 ? formatPct((p.capitalTotal / total) * 100) : '—'}</Dato>
      <Dato nombre="Cuenta">
        {p.cuentaId != null
          ? <button type="button" className={s.enlace} onClick={() => ir({ tipo: 'cuenta', id: p.cuentaId! })}>{p.cuentaNombre}</button>
          : 'Sin cuenta'}
      </Dato>
      <Dato nombre="Categoría">{p.categoriaNombre}</Dato>
      <Dato nombre="Divisa">{DIVISAS.find((d) => d.value === p.divisa)?.label ?? '—'}</Dato>
      <Dato nombre="Zona"><Partes de={resumir(p.zonas, ZONAS, formatPct)} /></Dato>
      <Dato nombre="Sector"><Partes de={resumir(p.sectores, SECTORES, formatPct)} /></Dato>
      <button type="button" className={s.enlace} onClick={() => ir({ tipo: 'datos', id: p.id })}>Cambiar divisa, zona y sector</button>
    </>
  )
}

function DetalleCuenta({ cuenta: c, posiciones, periodo, marco, ir, onIr }: Props & {
  cuenta: CuentaInversionResponse
  marco: { open: boolean; onClose: () => void; onBack?: () => void }
  ir: (v: Vista) => void
}) {
  const navigate = useNavigate()
  const [editar, setEditar] = useState(false)
  const { data: cuentas } = useCuentas()
  const { data: movimientos } = useTransacciones(c.id)
  const { data: ev } = usePatrimonioEvolucion(periodo, 'AUTO', [`c-${c.id}`])
  const suyas = posiciones.filter((p) => p.cuentaId === c.id)
  const ultimos = [...(movimientos ?? [])]
    .sort((a, b) => b.fechaTransaccion.localeCompare(a.fechaTransaccion) || b.id - a.id)
    .slice(0, 5)
  const color = c.color ?? '#2f81f7'
  return (
    <>
      <PanelLateral
        {...marco}
        title="Detalle de la cuenta"
        footer={
          <>
            <button type="button" className={`btn-ghost ${s.izquierda}`} onClick={() => setEditar(true)}>Editar</button>
            <button type="button" className="btn-ghost" onClick={() => navigate(`/movimientos?cuenta=${c.id}`)}>Ver movimientos</button>
          </>
        }
      >
        <div className={s.centro}>
          <b>{c.nombre}</b>
          <small>{plataformaLabel(c.plataforma) ?? 'Inversión'}</small>
          <div className={s.grande}>{formatEur(c.valorTotal)}</div>
          {ev && <CambioTexto cambio={cambio(ev, ev.total, PERIODOS.find((p) => p.value === periodo)!.frase)} completo />}
        </div>
        {ev && ev.total.filter((v) => v != null).length > 1 && (
          <div className={s.minilienzo}>
            <GraficoEvolucion fechas={ev.fechas} series={[{ nombre: 'Valor', valores: ev.total, color, area: true }]} />
          </div>
        )}
        <div className={s.acciones}>
          <button type="button" className={s.boton} onClick={() => ir({ tipo: 'nueva', id: c.id })}>+ Posición</button>
          <button type="button" className={s.suave} onClick={() => ir({ tipo: 'sacar', id: c.id })}>Sacar dinero</button>
        </div>
        <Dato nombre="En posiciones">{formatEur(c.valorPosiciones)}</Dato>
        <Dato nombre="Efectivo">{formatEur(c.efectivo)}</Dato>
        <Dato nombre="Capital aportado">{formatEur(c.capitalAportado)}</Dato>
        <Dato nombre="Plusvalía"><Plusvalia valor={c.plusvalia} pct={c.porcentajePlusvalia} /></Dato>
        <Dato nombre="Rendimientos 12 m"><span style={{ color: colorCifra('signo', c.rendimientos12m) }}>{formatEur(c.rendimientos12m)}</span></Dato>

        <h3 className={s.apartado}>Posiciones</h3>
        {suyas.length === 0 && <p className={s.nota}>Ninguna todavía.</p>}
        {suyas.map((p) => (
          <button key={p.id} type="button" className={s.enlaceFila} onClick={() => ir({ tipo: 'posicion', id: p.id })}>
            <span>
              <b>{nombreActivo(p)}</b>
              <small>{p.cantidad != null ? `${formatCantidad(p.cantidad)} × ${formatPrecio(p.precio)}` : detallePosicion(p)}</small>
            </span>
            <b>{formatEur(p.capitalTotal)}</b>
          </button>
        ))}
        <h3 className={s.apartado}>Últimos movimientos</h3>
        {movimientos && ultimos.length === 0 && (
          <p className={s.nota}>Ninguno todavía. Para meter dinero, haz una transferencia desde otra cuenta.</p>
        )}
        {ultimos.map((m) => (
          <div key={m.id} className={s.enlaceFila}>
            <span>{tituloMovimiento(m)}<small>{fechaCorta(m.fechaTransaccion)}</small></span>
            <b style={{ color: colorCifra('signo', m.importe) }}>{m.importe > 0 && '+'}{formatEur(m.importe)}</b>
          </div>
        ))}
      </PanelLateral>
      <CuentaInversionModal
        open={editar && !!cuentas}
        onClose={() => setEditar(false)}
        cuenta={cuentas?.find((x) => x.id === c.id)}
        onDeleted={() => onIr(null)}
      />
    </>
  )
}
