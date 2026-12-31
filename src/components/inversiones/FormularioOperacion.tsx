import { useState, type FormEvent } from 'react'
import Select from '@/components/ui/Select'
import { useCuentasAbiertas, useOperarInversion, useRetirarDeCuenta } from '@/hooks/useFinance'
import { hoyISO } from '@/lib/fecha'
import { formatCantidad, formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { CuentaInversionResponse, InversionResponse } from '@/types/api'
import { Campo, CampoDinero, CampoTexto, DesdeEfectivo, FECHA_MAL, fechaValida, numerico, useDesdeEfectivo, type Fallo } from './campos'
import type { Cuenta } from './cartera'
import { num } from './common'
import s from '@/pages/Inversiones.module.css'

/** Comprar o vender por unidades; aportar o retirar por importe si no tiene cantidad. */
export default function FormularioOperacion({
  formId, tipo, posicion: p, cuenta, onHecha, onGuardando,
}: {
  formId: string
  tipo: 'COMPRA' | 'VENTA'
  posicion: InversionResponse
  /** Donde está la posición, si está en alguna. */
  cuenta?: Cuenta
  /** Sin posición si se ha vendido entera. */
  onHecha: (p?: InversionResponse) => void
  onGuardando: (v: boolean) => void
}) {
  const operar = useOperarInversion()
  const compra = tipo === 'COMPRA'
  const porUnidades = p.cantidad != null
  const [cantidad, setCantidad] = useState('')
  const [precio, setPrecio] = useState(p.precio == null ? '' : String(Number(p.precio)))
  const [importe, setImporte] = useState('')
  const [comision, setComision] = useState('')
  const efectivo = useDesdeEfectivo(!!cuenta)
  const [fallo, setFallo] = useState<Fallo>(null)

  const [q, pr] = [num(cantidad), num(precio)]
  const dinero = porUnidades ? Math.round(q * pr * 100) / 100 : num(importe)
  const gasto = comision.trim() === '' ? 0 : num(comision)
  // Lo que sale de tu dinero al comprar o lo que te llega al vender.
  const neto = compra ? dinero + gasto : dinero - gasto
  const primero = porUnidades ? 'op-cantidad' : 'op-importe'

  function poner(fn: (v: string) => void) {
    return (v: string) => {
      fn(v)
      setFallo(null)
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (porUnidades && !(q > 0)) return setFallo({ campo: 'op-cantidad', texto: 'Escribe la cantidad.' })
    if (porUnidades && !(pr > 0)) return setFallo({ campo: 'op-precio', texto: 'Escribe el precio de una unidad.' })
    if (!(dinero > 0)) return setFallo({ campo: primero, texto: 'Escribe un importe mayor que 0.' })
    if (!compra && porUnidades && q > Number(p.cantidad))
      return setFallo({ campo: primero, texto: `Solo tienes ${formatCantidad(p.cantidad)}.` })
    if (!compra && !porUnidades && dinero > p.capitalTotal)
      return setFallo({ campo: primero, texto: `Como mucho, ${formatEur(p.capitalTotal)}.` })
    if (!(gasto >= 0) || neto <= 0) return setFallo({ campo: 'op-comision', texto: 'Tiene que ser menor que el importe.' })
    if (compra && cuenta && efectivo.descontar && neto > cuenta.efectivo)
      return setFallo({ campo: primero, texto: `Son ${formatEur(neto)} y solo hay ${formatEur(cuenta.efectivo)} de efectivo.` })
    if (!fechaValida(efectivo.fecha)) return setFallo({ campo: 'op-fecha', texto: FECHA_MAL })
    onGuardando(true)
    try {
      const queda = await operar.mutateAsync({
        id: p.id,
        tipo,
        ...(porUnidades ? { cantidad: q, precio: pr } : { importe: dinero }),
        ...(compra && { desdeEfectivo: !!cuenta && efectivo.descontar }),
        ...(gasto > 0 && { comision: gasto }),
        fecha: efectivo.fecha,
      })
      notifyOk(compra ? 'Compra guardada' : queda ? 'Venta guardada' : 'Venta guardada. Ya no te queda nada de esta posición')
      onHecha(queda)
    } catch (error) {
      notifyError(error)
    } finally {
      onGuardando(false)
    }
  }

  return (
    <form id={formId} onSubmit={guardar} noValidate>
      {porUnidades ? (
        <>
          <Campo id="op-cantidad" etiqueta="Cantidad" fallo={fallo} ayuda={compra ? undefined : `Tienes ${formatCantidad(p.cantidad)}.`}>
            <CampoTexto id="op-cantidad" valor={cantidad} onValor={poner(setCantidad)} fallo={fallo} {...numerico} />
          </Campo>
          <Campo id="op-precio" etiqueta="Precio de una unidad" fallo={fallo}>
            <CampoDinero id="op-precio" valor={precio} onValor={poner(setPrecio)} fallo={fallo} />
          </Campo>
        </>
      ) : (
        <Campo id="op-importe" etiqueta="Importe" fallo={fallo} ayuda={compra ? undefined : `Vale ${formatEur(p.capitalTotal)}.`}>
          <CampoDinero id="op-importe" valor={importe} onValor={poner(setImporte)} fallo={fallo} />
        </Campo>
      )}
      <Campo id="op-comision" etiqueta="Comisión (opcional)" fallo={fallo}>
        <CampoDinero id="op-comision" valor={comision} onValor={poner(setComision)} fallo={fallo} />
      </Campo>
      <Campo id="op-fecha" etiqueta="Fecha" fallo={fallo}>
        <CampoTexto id="op-fecha" type="date" max={hoyISO()} valor={efectivo.fecha} onValor={poner(efectivo.setFecha)} fallo={fallo} />
      </Campo>
      {(porUnidades || gasto > 0) && dinero > 0 && gasto >= 0 && (
        <p className={s.hint} style={{ margin: '0 0 12px' }} aria-live="polite">
          {compra ? 'Pagas' : 'Cobras'} <b>{formatEur(neto)}</b>.
        </p>
      )}
      {cuenta && (compra
        ? <DesdeEfectivo cuenta={cuenta.nombre} disponible={cuenta.efectivo} {...efectivo} />
        : <p className={s.hint} style={{ margin: '0 0 12px' }}>El dinero pasa al efectivo de {cuenta.nombre}.</p>)}
    </form>
  )
}

/** Lleva efectivo de la cuenta de inversión a otra cuenta: es una transferencia. */
export function FormularioSacar({ formId, cuenta, onHecho, onGuardando }: {
  formId: string
  cuenta: CuentaInversionResponse
  onHecho: () => void
  onGuardando: (v: boolean) => void
}) {
  const { data: cuentas } = useCuentasAbiertas()
  const corrientes = (cuentas ?? []).filter((c) => c.tipo !== 'INVERSION')
  const retirar = useRetirarDeCuenta()
  const [importe, setImporte] = useState('')
  const [elegida, setElegida] = useState<string | null>(null)
  const destino = elegida ?? String(cuenta.cuentaVinculadaId ?? corrientes[0]?.id ?? '')
  const [fecha, setFecha] = useState(hoyISO())
  const [fallo, setFallo] = useState<Fallo>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const dinero = num(importe)
    if (!(dinero > 0)) return setFallo({ campo: 'sacar-importe', texto: 'Escribe un importe mayor que 0.' })
    if (dinero > cuenta.efectivo) return setFallo({ campo: 'sacar-importe', texto: `Solo hay ${formatEur(cuenta.efectivo)} de efectivo.` })
    if (!destino) return setFallo({ campo: 'sacar-destino', texto: 'Elige la cuenta que recibe el dinero.' })
    if (!fecha) return setFallo({ campo: 'sacar-fecha', texto: 'Indica la fecha.' })
    onGuardando(true)
    try {
      await retirar.mutateAsync({ cuentaId: cuenta.id, cuentaDestinoId: Number(destino), importe: dinero, fecha })
      notifyOk('Retirada registrada')
      onHecho()
    } catch (error) {
      notifyError(error)
    } finally {
      onGuardando(false)
    }
  }

  return (
    <form id={formId} onSubmit={guardar} noValidate>
      <Campo id="sacar-importe" etiqueta="Importe" fallo={fallo}
        ayuda={`Hay ${formatEur(cuenta.efectivo)} de efectivo. Para sacar más, vende antes.`}>
        <CampoDinero id="sacar-importe" valor={importe} fallo={fallo} onValor={(v) => { setImporte(v); setFallo(null) }} />
      </Campo>
      <Campo id="sacar-destino" etiqueta="A qué cuenta va" fallo={fallo}>
        <Select id="sacar-destino" ariaLabel="A qué cuenta va" value={destino} onChange={setElegida} placeholder="Elige una cuenta"
          options={corrientes.map((c) => ({ value: String(c.id), label: c.nombreCuenta }))} />
      </Campo>
      <Campo id="sacar-fecha" etiqueta="Fecha" fallo={fallo}>
        <CampoTexto id="sacar-fecha" type="date" valor={fecha} onValor={setFecha} fallo={fallo} />
      </Campo>
    </form>
  )
}
