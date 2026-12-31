import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import MoneyInput from '@/components/ui/MoneyInput'
import Select from '@/components/ui/Select'
import { useCrearHuchas } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError } from '@/lib/notify'
import type { NuevaHucha, ResumenHuchas } from '@/types/api'
import Dibujo, { DIBUJOS, ElegirDibujo, IMAGENES, dibujoDe, type Imagen } from './Dibujo'
import FilaHucha from './FilaHucha'
import { BajaAlGastar, Campo, CampoFechaMeta, fallo } from './campos'
import { importeDe, mesTexto, redondear, vistaPrevia } from './comun'
import s from './Huchas.module.css'

const PASOS = ['Elegir', 'Metas', 'Aportación', 'Presupuesto']
const HECHO = 4

interface Borrador {
  /** Con qué dibujo se eligió: el que tiene ahora puede ser otro. */
  tipo: Imagen
  imagen: Imagen
  nombre: string
  meta: string
  mes: string
  anio: string
  baja: boolean
  cuentaId: number
  guardado: string
  toda: boolean
  falta: boolean
  aportacion: string
}

/** Alta de una o varias huchas en cuatro pasos, a pantalla completa. */
export default function Asistente({ resumen, cuentaId, onClose }: { resumen: ResumenHuchas; cuentaId?: number; onClose: () => void }) {
  const cuentas = resumen.cuentas.filter((c) => c.paraHuchas)
  const activas = resumen.huchas.filter((h) => !h.archivadaEl)
  const deInicio = cuentas.find((c) => c.id === cuentaId) ?? cuentas[0]
  const [paso, setPaso] = useState(0)
  const [act, setAct] = useState(0)
  const [lista, setLista] = useState<Borrador[]>([])
  const [err, setErr] = useState<{ i: number; campo: string; msg: string } | null>(null)
  const crear = useCrearHuchas()
  const confirm = useConfirm()
  const caja = useRef<HTMLDivElement>(null)

  // Lo de debajo no se puede tocar ni leer mientras está abierto.
  useEffect(() => {
    const raiz = document.getElementById('root')
    const foco = document.activeElement as HTMLElement | null
    raiz?.setAttribute('inert', '')
    return () => {
      raiz?.removeAttribute('inert')
      foco?.focus?.()
    }
  }, [])
  useEffect(() => {
    caja.current?.focus({ preventScroll: true })
    caja.current?.querySelector(`.${s.pasoCuerpo}`)?.scrollTo?.(0, 0)
  }, [paso])

  const cambia = (i: number, c: Partial<Borrador>) => {
    setLista((l) => l.map((b, j) => (j === i ? { ...b, ...c } : b)))
    setErr(null)
  }
  const cuenta = (id: number) => cuentas.find((c) => c.id === id)
  const guardado = (b: Borrador) => (b.toda ? Math.max(0, Number(cuenta(b.cuentaId)?.saldo ?? 0)) : importeDe(b.guardado) || 0)
  const fecha = (b: Borrador) => (b.mes && b.anio ? `${b.anio}-${b.mes}` : null)
  const vista = (b: Borrador) =>
    vistaPrevia({
      nombre: b.nombre.trim(), imagen: b.imagen, meta: importeDe(b.meta) || null, fechaMeta: fecha(b),
      aportacionMes: importeDe(b.aportacion) || null, bajaAlGastar: b.baja, guardado: guardado(b),
    })
  const error = (i: number, campo: string) => (err?.i === i && err.campo === campo ? err.msg : undefined)

  function elegir(tipo: Imagen) {
    setErr(null)
    setAct(0)
    setLista((l) =>
      l.some((b) => b.tipo === tipo)
        ? l.filter((b) => b.tipo !== tipo)
        : [...l, {
            tipo, imagen: tipo, nombre: tipo === 'otra' ? '' : DIBUJOS[tipo].nombre, meta: '', mes: '', anio: '',
            baja: tipo === 'emergencia', cuentaId: deInicio.id, guardado: '', toda: false, falta: false, aportacion: '',
          }])
  }

  /** Lo que falla en el paso, o null. El back lo vuelve a comprobar todo. */
  function revisar(): { i: number; campo: string; msg: string } | null {
    const usado = new Map<number, number>()
    for (let i = 0; i < lista.length; i++) {
      const b = lista[i]
      if (paso === 1) {
        const mal = fallo(b, importeDe(b.meta))
        if (mal) return { i, ...mal }
      }
      if (paso === 2) {
        const c = cuenta(b.cuentaId)!
        const suyas = activas.filter((h) => h.cuentaId === c.id)
        if (suyas.some((h) => h.todaLaCuenta)) return { i, campo: 'cuenta', msg: `Todo el saldo de ${c.nombre} ya está en otra hucha.` }
        if (b.toda) {
          if (suyas.length > 0 || lista.some((x, j) => j !== i && x.cuentaId === c.id))
            return { i, campo: 'cuenta', msg: `${c.nombre} tiene otra hucha: no se puede usar todo su saldo.` }
          continue
        }
        const n = importeDe(b.guardado)
        if (Number.isNaN(n)) return { i, campo: 'guardado', msg: 'Revisa el importe.' }
        if (b.falta || !n) continue
        const total = redondear((usado.get(c.id) ?? 0) + n)
        usado.set(c.id, total)
        if (total > Number(c.libre))
          return { i, campo: 'guardado', msg: `En ${c.nombre} solo hay ${formatEur(Number(c.libre))} libres. Si ese dinero no está en el saldo, márcalo abajo.` }
      }
      if (paso === 3 && Number.isNaN(importeDe(b.aportacion))) return { i, campo: 'aportacion', msg: 'Revisa el importe.' }
    }
    return null
  }

  async function seguir() {
    if (paso === HECHO) return onClose()
    const mal = revisar()
    if (mal) {
      setAct(mal.i)
      return setErr(mal)
    }
    if (paso < 3) return setPaso(paso + 1)
    try {
      await crear.mutateAsync(lista.map((b): NuevaHucha => ({
        cuentaId: b.cuentaId, nombre: b.nombre.trim(), imagen: b.imagen, meta: importeDe(b.meta), fechaMeta: fecha(b),
        aportacionMes: importeDe(b.aportacion) || null, bajaAlGastar: b.baja,
        guardado: b.toda ? 0 : guardado(b), faltaEnElSaldo: !b.toda && b.falta, todaLaCuenta: b.toda,
      })))
      setPaso(HECHO)
    } catch (e) {
      notifyError(e)
    }
  }

  function omitir() {
    setLista((l) => l.map((b) => ({ ...b, guardado: '', toda: false, falta: false })))
    setErr(null)
    setPaso(3)
  }

  async function salir() {
    if (paso !== HECHO && lista.length > 0 &&
      !(await confirm({ title: 'Salir sin crear', message: 'Se perderá lo que has escrito.', confirmText: 'Salir' }))) return
    onClose()
  }

  function teclas(e: KeyboardEvent) {
    if (e.key === 'Escape' && !e.defaultPrevented) salir()
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') {
      e.preventDefault()
      if (!crear.isPending) seguir()
    }
  }

  const b = lista[act]
  const totalMes = lista.reduce((t, x) => t + (importeDe(x.aportacion) || 0), 0)

  return createPortal(
    <div ref={caja} className={s.asistente} role="dialog" aria-modal="true" aria-label="Nueva hucha" tabIndex={-1} onKeyDown={teclas}>
      <header>
        {paso > 0 && paso !== HECHO ? (
          <button type="button" className={s.redondo} aria-label="Atrás" onClick={() => { setErr(null); setPaso(paso - 1) }}>←</button>
        ) : <span />}
        <ol>
          {PASOS.map((t, i) => <li key={t} aria-current={i === paso ? 'step' : undefined}>{t}</li>)}
        </ol>
        <button type="button" className={s.redondo} aria-label="Cerrar" onClick={salir}>×</button>
      </header>
      <div className={s.progreso}><i style={{ width: `${(paso + 1) * 20}%` }} /></div>

      <div className={s.pasoCuerpo}>
        {paso === 0 && (
          <div className={s.centrado}>
            <h2>Elige las huchas que quieres crear</h2>
            <p>Puedes marcar varias.</p>
            <div className={s.tipos}>
              {IMAGENES.map((k) => (
                <button key={k} type="button" aria-pressed={lista.some((x) => x.tipo === k)} onClick={() => elegir(k)}>
                  <Dibujo imagen={k} /><b>{DIBUJOS[k].nombre}</b>
                </button>
              ))}
            </div>
          </div>
        )}

        {paso === 1 && b && (
          <div className={`${s.centrado} ${s.metas}`}>
            <div>
              <h2>Pon tus metas</h2>
              {lista.map((x, i) => {
                const v = vista(x)
                return (
                  <button key={x.tipo} type="button" className={s.pestanaHucha} aria-pressed={i === act} onClick={() => { setAct(i); setErr(null) }}>
                    <Dibujo imagen={x.imagen} />
                    <span>
                      <b>{x.nombre.trim() || 'Sin nombre'}</b>
                      <small>{v.meta == null ? 'Sin meta' : `${formatEur(v.meta)} · ${v.fechaMeta ? mesTexto(v.fechaMeta) : 'sin fecha'}`}</small>
                    </span>
                    <i aria-hidden="true">›</i>
                  </button>
                )
              })}
            </div>
            <div key={b.tipo}>
              <div className={s.muestra} style={{ background: dibujoDe(b.imagen).fondo }}><Dibujo imagen={b.imagen} grande /></div>
              <ElegirDibujo valor={b.imagen} onChange={(imagen) => cambia(act, { imagen })} />
              <Campo id="alta-nombre" label="Nombre" error={error(act, 'nombre')}>
                <input id="alta-nombre" maxLength={80} placeholder="Ej.: Vacaciones" value={b.nombre} aria-invalid={!!error(act, 'nombre')} onChange={(e) => cambia(act, { nombre: e.target.value })} />
              </Campo>
              <Campo id="alta-meta" label="Meta (opcional)" error={error(act, 'meta')}>
                <MoneyInput id="alta-meta" step="0.01" min="0" placeholder="0,00" value={b.meta} aria-invalid={!!error(act, 'meta')} onChange={(e) => cambia(act, { meta: e.target.value })} />
              </Campo>
              <CampoFechaMeta mes={b.mes} anio={b.anio} error={error(act, 'fecha')} onChange={(c) => cambia(act, c)} />
              <BajaAlGastar valor={b.baja} onChange={(baja) => cambia(act, { baja })} />
            </div>
          </div>
        )}

        {(paso === 2 || paso === 3) && (
          <div className={s.conVista}>
            <div>
              <h2>{paso === 2 ? 'Añade lo que ya tienes guardado' : '¿Cuánto piensas apartar al mes?'}</h2>
              <p>
                {paso === 2
                  ? 'Cada hucha está en una cuenta. Así se ve lo que ya llevas y lo que falta.'
                  : 'Con esto te dice si vas a tiempo. No se aparta nada solo: lo asignas tú cada mes.'}
              </p>
              {paso === 3 && <div className={s.totalMes}><b>Total al mes</b><b>{formatEur(totalMes)}</b></div>}
              {lista.map((x, i) => {
                const c = cuenta(x.cuentaId)
                const v = vista(x)
                return (
                  <section key={x.tipo} className={`card ${s.tarjetaAlta}`} aria-label={x.nombre}>
                    <div className={s.tituloAlta}>
                      <Dibujo imagen={x.imagen} />
                      <span>
                        <b>{x.nombre}</b>
                        <small>
                          {paso === 2
                            ? `${c?.nombre}: ${formatEur(Number(c?.libre))} libres`
                            : v.haceFaltaMes ? `Hacen falta ${formatEur(v.haceFaltaMes)} al mes` : v.meta == null ? 'Sin meta' : v.falta === 0 ? 'Meta conseguida' : v.fechaMeta ? 'La fecha ya ha pasado' : 'Sin fecha'}
                        </small>
                      </span>
                    </div>
                    {paso === 2 ? (
                      <>
                        <div className={s.dosCampos}>
                          <Campo label="Cuenta" error={error(i, 'cuenta')}>
                            <Select
                              value={String(x.cuentaId)}
                              options={cuentas.map((q) => ({ value: String(q.id), label: q.nombre }))}
                              onChange={(q) => cambia(i, { cuentaId: Number(q) })}
                              ariaLabel={`Cuenta de ${x.nombre}`}
                            />
                          </Campo>
                          <Campo id={`alta-guardado-${i}`} label="Ya guardado" error={error(i, 'guardado')}>
                            <MoneyInput id={`alta-guardado-${i}`} step="0.01" min="0" placeholder="0,00" disabled={x.toda} value={x.toda ? '' : x.guardado} aria-invalid={!!error(i, 'guardado')} onChange={(e) => cambia(i, { guardado: e.target.value })} />
                          </Campo>
                        </div>
                        <label className={s.casilla}>
                          <input type="checkbox" checked={x.toda} onChange={(e) => cambia(i, { toda: e.target.checked })} />
                          <span>Usar todo el saldo de la cuenta<small>La hucha sube y baja con ella. Esa cuenta no puede tener otras.</small></span>
                        </label>
                        {!x.toda && (
                          <label className={s.casilla}>
                            <input type="checkbox" checked={x.falta} onChange={(e) => cambia(i, { falta: e.target.checked })} />
                            <span>Ese dinero falta en el saldo de la cuenta<small>Márcalo si hasta ahora no lo contabas: se suma.</small></span>
                          </label>
                        )}
                      </>
                    ) : (
                      <Campo id={`alta-mes-${i}`} label="Al mes" error={error(i, 'aportacion')}>
                        <MoneyInput id={`alta-mes-${i}`} step="0.01" min="0" placeholder="0,00" value={x.aportacion} aria-invalid={!!error(i, 'aportacion')} onChange={(e) => cambia(i, { aportacion: e.target.value })} />
                      </Campo>
                    )}
                  </section>
                )
              })}
            </div>
            <aside aria-label="Cómo quedan">
              <h2>Huchas</h2>
              <Resumidas lista={lista.map(vista)} />
            </aside>
          </div>
        )}

        {paso === HECHO && (
          <div className={s.centrado}>
            <h2>Ya están en marcha</h2>
            <p>Las tienes en Huchas y dentro de su cuenta.</p>
            <Resumidas lista={lista.map(vista)} />
          </div>
        )}
      </div>

      <footer>
        {paso === 2 && <button type="button" className="btn-ghost" onClick={omitir}>Omitir</button>}
        <button type="button" className={s.btn} disabled={lista.length === 0 || crear.isPending} onClick={seguir}>
          {paso === HECHO ? 'Ver huchas' : paso < 3 ? 'Continuar' : crear.isPending ? 'Creando…' : 'Crear'}
        </button>
      </footer>
    </div>,
    document.body,
  )
}

const Resumidas = ({ lista }: { lista: ReturnType<typeof vistaPrevia>[] }) => (
  <section className={`card ${s.objetivos}`}>
    {lista.map((v, i) => <div key={i} className={s.objetivo}><FilaHucha de={v} /></div>)}
  </section>
)
