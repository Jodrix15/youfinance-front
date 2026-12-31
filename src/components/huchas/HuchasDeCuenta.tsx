import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useHuchas } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import type { Hucha } from '@/types/api'
import AsignarModal from './AsignarModal'
import { dibujoDe } from './Dibujo'
import { Barra } from './FilaHucha'
import s from './Huchas.module.css'

const GRIS = '#8b949e'
const Punto = ({ color }: { color: string }) => <i className={s.punto} style={{ background: color }} />

/** Las huchas de una cuenta, debajo de su fila en Cuentas. Al pulsar una se abre su panel. */
export function HuchasPlegadas({ huchas, elegida, onElegir }: { huchas: Hucha[]; elegida?: number; onElegir: (id: number) => void }) {
  return (
    <div className={s.plegadas}>
      {huchas.map((h) => (
        <button key={h.id} type="button" aria-pressed={h.id === elegida} onClick={() => onElegir(h.id)}>
          <span><Punto color={dibujoDe(h.imagen).fondo} /><b>{h.nombre}</b></span>
          {h.meta != null ? <Barra de={h} /> : <span />}
          <span>{formatEur(Number(h.disponible))}</span>
        </button>
      ))}
    </div>
  )
}

/** En la ficha de la cuenta: cuánto está libre y cuánto en cada hucha. */
export default function HuchasDeCuenta({ cuentaId, elegida, onElegir }: { cuentaId: number; elegida?: number; onElegir: (id: number) => void }) {
  const { data } = useHuchas()
  const [asignando, setAsignando] = useState(false)
  const cuenta = data?.cuentas.find((c) => c.id === cuentaId)
  if (!data || !cuenta) return null
  const suyas = data.huchas.filter((h) => h.cuentaId === cuentaId && !h.archivadaEl)
  const libre = Number(cuenta.libre)
  const nueva = (
    <Link to={`/huchas?nueva=${cuentaId}`} className={suyas.length ? `${s.parte} ${s.nuevaParte}` : s.enlace}>+ Nueva hucha</Link>
  )
  if (suyas.length === 0)
    return (
      <section className={`card ${s.enCuenta}`} aria-label="Huchas">
        <div className={s.tituloLista}><h2>Huchas</h2>{nueva}</div>
      </section>
    )
  const toda = suyas.some((h) => h.todaLaCuenta)
  return (
    <section className={`card ${s.enCuenta}`} aria-label="Huchas">
      <div className={s.tituloLista}>
        <h2>Libre y en huchas</h2>
        {!toda && <button type="button" className={s.suave} onClick={() => setAsignando(true)}>Asignar dinero</button>}
      </div>
      <div className={s.tira} aria-hidden="true">
        {libre > 0 && <i style={{ flexGrow: libre, background: GRIS }} />}
        {suyas.filter((h) => Number(h.disponible) > 0).map((h) => (
          <i key={h.id} style={{ flexGrow: Number(h.disponible), background: dibujoDe(h.imagen).fondo }} />
        ))}
      </div>
      <div className={s.partes}>
        <div className={s.parte}>
          <span><Punto color={GRIS} />Libre</span>
          <b data-mal={libre < 0 || undefined}>{formatEur(libre)}</b>
          <small>Lo que no está en huchas</small>
        </div>
        {suyas.map((h) => (
          <button key={h.id} type="button" className={s.parte} aria-pressed={h.id === elegida} onClick={() => onElegir(h.id)}>
            <span><Punto color={dibujoDe(h.imagen).fondo} />{h.nombre}</span>
            <b data-mal={Number(h.disponible) < 0 || undefined}>{formatEur(Number(h.disponible))}</b>
            <Barra de={h} />
            <small>{h.meta != null ? `Meta: ${formatEur(Number(h.meta))}` : 'Sin meta'}</small>
          </button>
        ))}
        {!toda && nueva}
      </div>
      {libre < 0 && (
        <p className={s.aviso}>
          Tienes en huchas {formatEur(-libre)} más de lo que hay en la cuenta. Saca dinero de alguna o revisa si falta un movimiento.
        </p>
      )}
      {asignando && <AsignarModal resumen={data} cuentaId={cuentaId} onClose={() => setAsignando(false)} />}
    </section>
  )
}
