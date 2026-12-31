import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AsignarModal from '@/components/huchas/AsignarModal'
import Asistente from '@/components/huchas/Asistente'
import CuentasModal from '@/components/huchas/CuentasModal'
import FilaHucha from '@/components/huchas/FilaHucha'
import { IconoCuenta } from '@/components/huchas/campos'
import { conSigno, mesTexto } from '@/components/huchas/comun'
import Desplegable from '@/components/inversiones/Desplegable'
import Icono from '@/components/patrimonio/Icono'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'
import { useDeudas, useHuchas, useOrdenarHuchas, useRecuperarHucha } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Hucha, ResumenHuchas } from '@/types/api'
import s from '@/components/huchas/Huchas.module.css'

type Ventana = 'asignar' | 'cuentas' | 'nueva'

/** Objetivos de ahorro dentro de las cuentas, y lo que queda por pagar de las deudas. */
export default function Huchas() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const deudas = useLocation().pathname === '/huchas/deudas'
  const { data, isLoading, isError, error } = useHuchas()
  // Se abre desde la ficha de una cuenta con /huchas?nueva=ID.
  const nuevaEn = params.get('nueva')
  const [abierta, setAbierta] = useState<Ventana | null>(null)
  const ventana = abierta ?? (nuevaEn ? 'nueva' : null)
  const [verArchivadas, setVerArchivadas] = useState(false)
  const [orden, setOrden] = useState<number[] | null>(null)
  const ordenar = useOrdenarHuchas()

  function cerrar() {
    setAbierta(null)
    if (nuevaEn) setParams({}, { replace: true })
  }

  const activas = data?.huchas.filter((h) => !h.archivadaEl) ?? []
  const archivadas = data?.huchas.filter((h) => h.archivadaEl) ?? []
  const nueva = () => {
    if (!data?.cuentas.length) return navigate('/cuentas')
    setAbierta(data.cuentas.some((c) => c.paraHuchas) ? 'nueva' : 'cuentas')
  }

  async function guardarOrden() {
    const ids = orden!
    if (ids.some((id, i) => id !== activas[i]?.id)) {
      try {
        await ordenar.mutateAsync(ids)
        notifyOk('Orden guardado')
      } catch (e) {
        notifyError(e)
      }
    }
    setOrden(null)
  }

  return (
    <div className="pantalla-fija">
      <div className={s.cabecera}>
        <nav className={s.pestanas} aria-label={t('nav.huchas')}>
          <NavLink to="/huchas" end>Ahorrar</NavLink>
          <NavLink to="/huchas/deudas">Pagar deudas</NavLink>
        </nav>
        {!deudas && data && data.huchas.length > 0 && (
          <div className={s.botones}>
            <Desplegable boton="Gestionar">
              {(cerrarMenu) => (
                <div className={s.menu}>
                  <button type="button" disabled={activas.length < 2} onClick={() => { setOrden(activas.map((h) => h.id)); cerrarMenu() }}>Ordenar huchas</button>
                  <button type="button" onClick={() => { setAbierta('cuentas'); cerrarMenu() }}>Elegir cuentas</button>
                  <button type="button" onClick={() => { setVerArchivadas((v) => !v); cerrarMenu() }}>
                    {verArchivadas ? 'Esconder' : 'Ver'} archivadas ({archivadas.length})
                  </button>
                </div>
              )}
            </Desplegable>
            <button type="button" className={s.suave} onClick={() => setAbierta('asignar')}>Asignar dinero</button>
            <button type="button" className={s.btn} onClick={nueva}>+ Nueva hucha</button>
          </div>
        )}
      </div>

      <div className="pantalla-scroll">
        {deudas ? (
          <Deudas />
        ) : isLoading ? (
          <Skeleton height={320} radius="var(--r-lg)" />
        ) : isError || !data ? (
          <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
        ) : data.huchas.length === 0 ? (
          <div className="card">
            <EmptyState
              message={data.cuentas.length
                ? 'Aparta dinero para lo que quieras sin moverlo de tu cuenta: el saldo no cambia, y ves cuánto llevas y cuánto te queda libre.'
                : 'Una hucha está dentro de una cuenta corriente. Añade primero la cuenta.'}
              actionLabel={data.cuentas.length ? 'Crear tu primera hucha' : 'Ir a Cuentas'}
              onAction={nueva}
            />
          </div>
        ) : (
          <div className={s.columnas}>
            <div>
              {orden ? (
                <Ordenar huchas={activas} orden={orden} onChange={setOrden} onListo={guardarOrden} ocupado={ordenar.isPending} />
              ) : (
                <section className={`card ${s.objetivos}`} aria-label="Huchas">
                  <div className={s.tituloLista}>
                    <h2>Disponible en tus huchas</h2>
                    <b>{formatEur(activas.reduce((n, h) => n + Number(h.disponible), 0))}</b>
                  </div>
                  {activas.map((h) => (
                    <Link key={h.id} to={`/huchas/${h.id}`} className={s.objetivo}><FilaHucha de={h} cuenta={h.cuentaNombre} /></Link>
                  ))}
                  {activas.length === 0 && <p className={s.vacio}>Ahora no tienes ninguna en marcha.</p>}
                </section>
              )}
              {verArchivadas && <Archivadas lista={archivadas} />}
            </div>
            <Lado resumen={data} />
          </div>
        )}
      </div>

      {data && ventana === 'asignar' && <AsignarModal resumen={data} onClose={cerrar} />}
      {data && ventana === 'cuentas' && <CuentasModal resumen={data} onClose={cerrar} />}
      {data && ventana === 'nueva' && data.cuentas.some((c) => c.paraHuchas) && (
        <Asistente resumen={data} cuentaId={Number(nuevaEn) || undefined} onClose={cerrar} />
      )}
    </div>
  )
}

function Ordenar({ huchas, orden, onChange, onListo, ocupado }: {
  huchas: Hucha[]
  orden: number[]
  onChange: (ids: number[]) => void
  onListo: () => void
  ocupado: boolean
}) {
  const [arrastrada, setArrastrada] = useState<number | null>(null)
  function mover(id: number, a: number) {
    if (a < 0 || a >= orden.length) return
    const l = orden.filter((x) => x !== id)
    l.splice(a, 0, id)
    onChange(l)
  }
  return (
    <section className={`card ${s.objetivos}`} aria-label="Ordenar huchas">
      <div className={s.tituloLista}>
        <h2>Arrastra las huchas o usa las flechas</h2>
        <button type="button" className={s.btn} disabled={ocupado} onClick={onListo}>Listo</button>
      </div>
      {orden.map((id, i) => {
        const h = huchas.find((x) => x.id === id)
        if (!h) return null
        return (
          <div
            key={id}
            className={`${s.objetivo} ${s.moviendo}`}
            draggable
            data-arrastrada={arrastrada === id || undefined}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setArrastrada(id) }}
            onDragEnd={() => setArrastrada(null)}
            onDragOver={(e) => {
              e.preventDefault()
              if (arrastrada != null && arrastrada !== id) mover(arrastrada, i)
            }}
            onDrop={(e) => e.preventDefault()}
          >
            <FilaHucha
              de={h}
              cuenta={h.cuentaNombre}
              lado={(
                <span className={s.flechas}>
                  <button type="button" className={s.suave} aria-label={`Subir ${h.nombre}`} disabled={i === 0} onClick={() => mover(id, i - 1)}>↑</button>
                  <button type="button" className={s.suave} aria-label={`Bajar ${h.nombre}`} disabled={i === orden.length - 1} onClick={() => mover(id, i + 1)}>↓</button>
                </span>
              )}
            />
          </div>
        )
      })}
    </section>
  )
}

function Archivadas({ lista }: { lista: Hucha[] }) {
  const recuperar = useRecuperarHucha()
  return (
    <section className={`card ${s.objetivos}`} aria-label="Archivadas">
      <div className={s.tituloLista}><h2>Archivadas</h2></div>
      {lista.length === 0 && <p className={s.vacio}>No hay ninguna.</p>}
      {lista.map((h) => (
        <div key={h.id} className={s.archivada}>
          <Link to={`/huchas/${h.id}`}>{h.nombre}<small>{h.cuentaNombre}</small></Link>
          <button
            type="button"
            className={s.suave}
            disabled={recuperar.isPending}
            onClick={() => recuperar.mutate(h.id, { onSuccess: () => notifyOk('Hucha recuperada'), onError: (e) => notifyError(e) })}
          >
            Recuperar
          </button>
        </div>
      ))}
    </section>
  )
}

function Lado({ resumen }: { resumen: ResumenHuchas }) {
  const cuentas = resumen.cuentas.filter((c) => c.paraHuchas)
  const libre = cuentas.reduce((n, c) => n + Number(c.libre), 0)
  const linea = (nombre: string, valor: string) => <div className={s.linea}><span>{nombre}</span><b>{valor}</b></div>
  return (
    <aside className={s.lado}>
      <section className={`card ${s.objetivos}`} aria-label="Libre para tus huchas">
        <div className={s.libre} data-mal={libre < 0 || undefined}><b>{formatEur(libre)}</b><span>Libre para tus huchas</span></div>
        {cuentas.map((c) => (
          <details key={c.id} className={s.cuentaLibre}>
            <summary><IconoCuenta /><span>{c.nombre}</span><b data-mal={Number(c.libre) < 0 || undefined}>{formatEur(Number(c.libre))}</b></summary>
            {linea('Saldo de la cuenta', formatEur(Number(c.saldo)))}
            {resumen.huchas.filter((h) => h.cuentaId === c.id && !h.archivadaEl).map((h) => (
              <div key={h.id} className={s.linea}><span>{h.nombre}</span><b>{conSigno(-Number(h.disponible))}</b></div>
            ))}
          </details>
        ))}
      </section>
      <section className="card" aria-label="Este mes">
        <h2>Este mes</h2>
        {linea('Piensas apartar', formatEur(Number(resumen.previstoMes)))}
        {linea('Apartado, en el presupuesto', formatEur(Number(resumen.apartadoMes)))}
        {linea('Hace falta al mes', formatEur(Number(resumen.haceFaltaMes)))}
      </section>
    </aside>
  )
}

function Deudas() {
  const { data, isLoading, isError, error } = useDeudas()
  const navigate = useNavigate()
  if (isLoading) return <Skeleton height={320} radius="var(--r-lg)" />
  if (isError || !data) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  const vivas = data.filter((d) => Number(d.cantidadPendiente) > 0)
  if (vivas.length === 0)
    return (
      <div className="card">
        <EmptyState message="No tienes nada pendiente de pagar." actionLabel="Ir a Deudas" onAction={() => navigate('/deudas')} />
      </div>
    )
  return (
    <>
      <section className={`card ${s.objetivos}`} aria-label="Deudas">
        <div className={s.tituloLista}>
          <h2>Te queda por pagar</h2>
          <b>{formatEur(vivas.reduce((n, d) => n + Number(d.cantidadPendiente), 0))}</b>
        </div>
        {vivas.map((d) => {
          const total = Number(d.importeTotal)
          const pct = total > 0 ? Math.max(0, Math.min(100, (Number(d.cantidadPagada) / total) * 100)) : 0
          return (
            <Link key={d.id} to={`/cuentas/d-${d.id}`} className={s.objetivo}>
              <span className={`${s.dibujo} ${s.dibujoDeuda}`}><Icono clase="DEUDA" color="#fff" /></span>
              <span className={s.que}>
                <span className={s.quien}><b>{d.nombreDeuda}</b><small>{d.acreedor}</small></span>
                <span className={s.como}><small>{d.fechaVencimiento ? `Hasta ${mesTexto(d.fechaVencimiento)}` : 'Sin fecha'}</small></span>
              </span>
              <span className={s.cifra}><b>{formatEur(Number(d.cantidadPendiente))}</b><small>{Math.floor(pct)} % pagado de {formatEur(total)}</small></span>
              <span className={s.barra}><i style={{ width: `${pct}%` }} /></span>
            </Link>
          )
        })}
      </section>
      <Link to="/deudas" className={s.enlace}>Gestionar en Deudas</Link>
    </>
  )
}
