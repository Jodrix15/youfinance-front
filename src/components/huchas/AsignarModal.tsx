import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import { useAsignarDinero } from '@/hooks/useFinance'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { CuentaHuchas, Hucha, ResumenHuchas } from '@/types/api'
import Dibujo from './Dibujo'
import { Campo, IconoCuenta, Opcion } from './campos'
import { importeDe } from './comun'
import s from './Huchas.module.css'

const FORM_ID = 'form-asignar'

/** Un lado del traspaso: una hucha o lo libre de una cuenta. */
type Lado = { clave: string; nombre: string; cuentaId: number; cuenta?: CuentaHuchas; hucha?: Hucha }

interface Props {
  resumen: ResumenHuchas
  /** Con ella ya elegida como destino, o como origen si es para sacar. */
  huchaId?: number
  sacar?: boolean
  /** Con lo libre de esa cuenta ya elegido como origen. */
  cuentaId?: number
  onClose: () => void
}

/** Pasa dinero de lo libre a una hucha, al revés o entre dos huchas de la misma cuenta. */
export default function AsignarModal({ resumen, huchaId, sacar, cuentaId, onClose }: Props) {
  const activas = resumen.huchas.filter((h) => !h.archivadaEl && !h.todaLaCuenta)
  const conToda = new Set(resumen.huchas.filter((h) => !h.archivadaEl && h.todaLaCuenta).map((h) => h.cuentaId))
  const lados: Lado[] = [
    ...resumen.cuentas.filter((c) => c.paraHuchas && !conToda.has(c.id)).map((c) => ({ clave: `c${c.id}`, nombre: c.nombre, cuentaId: c.id, cuenta: c })),
    ...activas.map((h) => ({ clave: `h${h.id}`, nombre: h.nombre, cuentaId: h.cuentaId, hucha: h })),
  ]
  const deHucha = activas.find((h) => h.id === huchaId)
  const inicial = deHucha?.cuentaId ?? cuentaId
  const libre = inicial ? `c${inicial}` : ''
  const suya = deHucha ? `h${deHucha.id}` : ''
  const [desde, setDesde] = useState(sacar ? suya : libre)
  const [a, setA] = useState(sacar ? libre : suya)
  const [importe, setImporte] = useState('')
  const [fecha, setFecha] = useState(hoyISO)
  const [enPresupuesto, setEnPresupuesto] = useState(true)
  const [err, setErr] = useState<{ campo: string; msg: string } | null>(null)
  const asignar = useAsignarDinero()
  const confirm = useConfirm()

  const lado = (clave: string) => lados.find((l) => l.clave === clave)
  const sePuede = lados.some((l) => l.hucha)

  async function salir() {
    if (importe && !(await confirm({ title: 'Salir sin guardar', message: 'No se moverá el dinero.', confirmText: 'Salir' }))) return
    onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const o = lado(desde)
    const d = lado(a)
    const n = importeDe(importe)
    if (!o) return setErr({ campo: 'desde', msg: 'Elige de dónde sale.' })
    if (!d) return setErr({ campo: 'a', msg: 'Elige a dónde va.' })
    if (!n) return setErr({ campo: 'importe', msg: 'El importe debe ser mayor que 0.' })
    if (!fecha) return setErr({ campo: 'fecha', msg: 'Indica la fecha.' })
    try {
      await asignar.mutateAsync({ desdeHuchaId: o.hucha?.id ?? null, aHuchaId: d.hucha?.id ?? null, importe: n, fecha, enPresupuesto })
      notifyOk(`${formatEur(n)} de ${o.nombre} a ${d.nombre}`)
      onClose()
    } catch (error) {
      notifyError(error)
    }
  }
  const error = (campo: string) => (err?.campo === campo ? err.msg : undefined)

  return (
    <Modal
      open
      onClose={salir}
      closeOnBackdrop={!importe}
      maxWidth={560}
      title="Asignar dinero"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={salir}>Cancelar</button>
          {sePuede && <button type="submit" form={FORM_ID} className={s.btn} disabled={asignar.isPending}>{asignar.isPending ? 'Guardando…' : 'Guardar'}</button>}
        </>
      }
    >
      {!sePuede ? (
        <p className={s.nota}>No tienes ninguna hucha a la que mover dinero. Las que usan todo el saldo de su cuenta suben y bajan con ella.</p>
      ) : (
        <form id={FORM_ID} onSubmit={submit} noValidate>
          <Elegir label="Desde" lados={lados} valor={lado(desde)} otro={lado(a)} error={error('desde')} onChange={(v) => { setDesde(v); setErr(null) }} />
          <button type="button" className={s.invertir} aria-label="Cambiar el sentido" title="Cambiar el sentido" onClick={() => { setDesde(a); setA(desde) }}>⇅</button>
          <Elegir label="A" lados={lados} valor={lado(a)} otro={lado(desde)} error={error('a')} onChange={(v) => { setA(v); setErr(null) }} />
          <Campo id="asignar-importe" label="Importe" error={error('importe')}>
            <MoneyInput id="asignar-importe" data-autofocus={inicial ? true : undefined} step="0.01" min="0" placeholder="0,00" value={importe} aria-invalid={!!error('importe')} onChange={(e) => { setImporte(e.target.value); setErr(null) }} />
          </Campo>
          <Campo id="asignar-fecha" label="Fecha" error={error('fecha')}>
            <input id="asignar-fecha" type="date" value={fecha} onChange={(e) => { setFecha(e.target.value); setErr(null) }} />
          </Campo>
          <Opcion
            titulo="Incluir en el presupuesto"
            detalle="Cuenta en lo apartado del mes. El saldo de la cuenta no cambia."
            valor={enPresupuesto}
            onChange={setEnPresupuesto}
          />
        </form>
      )}
    </Modal>
  )
}

const detalle = (l: Lado) =>
  l.cuenta
    ? `${formatEur(Number(l.cuenta.libre))} libres`
    : `${formatEur(Number(l.hucha!.disponible))} disponibles${l.hucha!.falta != null ? ` · faltan ${formatEur(Number(l.hucha!.falta))}` : ''}`

/** Por qué no se puede elegir, según lo que haya en el otro lado. */
function motivo(l: Lado, otro: Lado | undefined): string | null {
  if (!otro) return null
  if (l.clave === otro.clave) return 'Ya elegida en el otro lado'
  if (l.cuenta && otro.cuenta) return 'Entre cuentas, haz una transferencia'
  if (l.cuentaId !== otro.cuentaId) return `${l.hucha ? 'Está' : `${otro.nombre} está`} en ${(l.hucha ?? otro.hucha)?.cuentaNombre}`
  return null
}

function Elegir({ label, lados, valor, otro, error, onChange }: {
  label: string
  lados: Lado[]
  valor?: Lado
  otro?: Lado
  error?: string
  onChange: (clave: string) => void
}) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  const icono = (l?: Lado) => (l?.hucha ? <Dibujo imagen={l.hucha.imagen} /> : <IconoCuenta />)
  const grupo = (titulo: string, l: Lado[]) => l.length > 0 && (
    <div role="group" aria-label={titulo}>
      <p>{titulo}</p>
      {l.map((x) => {
        const mal = motivo(x, otro)
        return (
          <button
            key={x.clave}
            type="button"
            aria-pressed={x.clave === valor?.clave}
            disabled={!!mal}
            onClick={() => {
              onChange(x.clave)
              setAbierto(false)
              boton.current?.focus()
            }}
          >
            {icono(x)}
            <span><b>{x.nombre}</b><small>{mal ?? detalle(x)}</small></span>
          </button>
        )
      })}
    </div>
  )
  const pueden = lados.filter((l) => !motivo(l, otro))

  return (
    <div className={s.campo} ref={caja}>
      <label id={`${id}-l`} htmlFor={id}>{label}</label>
      <button ref={boton} type="button" id={id} className={s.elegido} aria-expanded={abierto} aria-invalid={!!error} aria-labelledby={`${id}-l ${id}-v`} onClick={() => setAbierto((v) => !v)}>
        {icono(valor)}
        <span id={`${id}-v`}>{valor ? <><b>{valor.nombre}</b><small>{detalle(valor)}</small></> : 'Elige una cuenta o una hucha'}</span>
        <i aria-hidden="true">⌄</i>
      </button>
      {abierto && (
        <div className={s.lista}>
          {grupo('Cuentas', pueden.filter((l) => l.cuenta))}
          {grupo('Huchas', pueden.filter((l) => l.hucha))}
          {grupo('No se puede desde aquí', lados.filter((l) => motivo(l, otro)))}
        </div>
      )}
      {error && <div className={s.error} role="alert">{error}</div>}
    </div>
  )
}
