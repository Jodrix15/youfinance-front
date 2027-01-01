import { Link } from 'react-router-dom'
import { useCobrarPrestamo, usePrestamos, useSoltarCobro } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Movimiento } from '@/types/api'
import { sumar } from './comun'
import { nombraA } from './prestamos'
import s from './Deudas.module.css'

interface Props {
  movimiento: Movimiento
  /** Hay cambios sin guardar en el formulario. */
  bloqueado: boolean
  onRepartir: () => void
}

/** En el detalle de un movimiento: quién debe parte de un gasto, o qué préstamo devuelve un ingreso. */
export default function EnPrestamos({ movimiento: m, bloqueado, onRepartir }: Props) {
  const { data } = usePrestamos()
  const cobrar = useCobrarPrestamo()
  const soltar = useSoltarCobro()
  if (!data) return null
  const aviso = bloqueado ? 'Guarda antes los cambios' : undefined

  async function hacer(accion: Promise<unknown>, texto: string) {
    try {
      await accion
      // Abajo a la derecha taparía los botones del panel.
      notifyOk(texto, 'bottom-center')
    } catch (e) {
      notifyError(e)
    }
  }

  if (m.tipoMovimiento === 'GASTO') {
    const suyos = data.filter((p) => p.movimiento?.id === m.id).sort((a, b) => a.id - b.id)
    return (
      <section className={s.caja} aria-label="Me deben una parte">
        <b>Me deben una parte</b>
        {suyos.length === 0 ? (
          <>
            <p className={s.nota}>Si has pagado por otros, o lo has prestado, apúntalo aquí. Esa parte no contará como gasto tuyo.</p>
            <button type="button" className={s.suave} disabled={bloqueado} title={aviso} onClick={onRepartir}>Apuntar quién me debe</button>
          </>
        ) : (
          <>
            {suyos.map((p) => (
              <div key={p.id} className={s.linea}>
                <Link to={`/deudas/me-deben?prestamo=${p.id}`}>{p.quien}</Link>
                <b>{p.perdidoEl ? 'Perdido' : Number(p.pendiente) > 0 ? formatEur(Number(p.pendiente)) : 'Devuelto'}</b>
              </div>
            ))}
            <div className={s.tuyo}>
              <span>Cuenta como gasto tuyo</span>
              <b>{formatEur(Math.abs(Number(m.importe)) - sumar(suyos, (p) => Number(p.importe) - Number(p.perdido)))}</b>
            </div>
          </>
        )}
      </section>
    )
  }

  const suyo = data.find((p) => p.cobros.some((c) => c.id === m.id))
  if (suyo)
    return (
      <section className={s.caja} aria-label="Devolución">
        <b>Devolución de <Link to={`/deudas/me-deben?prestamo=${suyo.id}`}>{suyo.quien}</Link></b>
        <p className={s.nota}>No cuenta como ingreso.</p>
        <button
          type="button"
          className={s.enlace}
          disabled={bloqueado || soltar.isPending}
          title={aviso}
          onClick={() => void hacer(soltar.mutateAsync({ id: suyo.id, transaccionId: m.id }), 'Vuelve a contar como ingreso')}
        >
          No es una devolución
        </button>
      </section>
    )
  const posibles = data
    .filter((p) => Number(p.pendiente) > 0)
    .sort((a, b) => Number(nombraA(m.descripcion, b.quien)) - Number(nombraA(m.descripcion, a.quien)))
    .slice(0, 3)
  if (!posibles.length) return null
  return (
    <section className={s.caja} aria-label="¿Es una devolución?">
      <b>¿Es una devolución?</b>
      <p className={s.nota}>Enlázalo con lo que te deben y dejará de contar como ingreso.</p>
      <div className={s.atajos}>
        {posibles.map((p) => (
          <button
            key={p.id}
            type="button"
            className={s.suave}
            disabled={bloqueado || cobrar.isPending}
            title={aviso}
            onClick={() => void hacer(cobrar.mutateAsync({ id: p.id, transaccionId: m.id }), 'Enlazado')}
          >
            {p.quien}, {formatEur(Number(p.pendiente))}
          </button>
        ))}
      </div>
    </section>
  )
}
