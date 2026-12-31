import { formatEur } from '@/lib/format'
import type { CuentaResponse } from '@/types/api'
import s from './Movimientos.module.css'

interface Props {
  cuentas: CuentaResponse[]
  /** Cuenta por la que se filtra; sin ella, todas. */
  elegida?: number
  onElegir: (id?: number) => void
}

/** Saldo de cada cuenta, siempre a la vista. Al pulsar una se filtra la lista. */
export default function SaldosCuentas({ cuentas, elegida, onElegir }: Props) {
  // Primero las de banco; en las de inversión el saldo es el efectivo sin invertir.
  // Las cerradas solo salen si se llega a ellas desde su ficha.
  const orden = cuentas
    .filter((c) => !c.cerradaEl || c.id === elegida)
    .sort((a, b) => Number(a.tipo === 'INVERSION') - Number(b.tipo === 'INVERSION'))
  const total = cuentas.reduce((t, c) => t + Number(c.saldo), 0)

  const tarjeta = (id: number | undefined, nombre: string, saldo: number, nota?: string) => (
    <button
      key={id ?? 'todas'}
      type="button"
      className={s.saldo}
      aria-pressed={elegida === id}
      title={nombre}
      // Pulsar la que ya está elegida vuelve a todas.
      onClick={() => onElegir(elegida === id ? undefined : id)}
    >
      <span className={s.saldoNombre}>
        <span>{nombre}</span>
        {nota && <small>{nota}</small>}
      </span>
      <span className={s.saldoImporte} data-negativo={saldo < 0 || undefined}>
        {formatEur(saldo)}
      </span>
    </button>
  )

  return (
    <div className={s.saldos} role="group" aria-label="Saldo de cada cuenta">
      {tarjeta(undefined, 'Todas las cuentas', total)}
      {orden.map((c) =>
        tarjeta(c.id, c.nombreCuenta, Number(c.saldo), c.tipo === 'INVERSION' ? 'efectivo' : undefined),
      )}
    </div>
  )
}
