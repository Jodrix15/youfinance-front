import { Link } from 'react-router-dom'
import { useCuentasAbiertas } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import { Cifra, Icono, Lista } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

export default function CuentasWidget() {
  const { data, isLoading, isError } = useCuentasAbiertas()
  // Solo corrientes: el efectivo de las cuentas de inversión está en Inversiones.
  const cuentas = data?.filter((c) => c.tipo !== 'INVERSION') ?? []

  return (
    <WidgetFrame>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : cuentas.length === 0 ? (
        <WidgetEmpty message="Sin cuentas registradas." enlace={{ a: '/cuentas', texto: 'Añadir una cuenta' }} />
      ) : (
        <>
          <Cifra valor={cuentas.reduce((a, c) => a + Number(c.saldo || 0), 0)}>
            en {cuentas.length} {cuentas.length === 1 ? 'cuenta' : 'cuentas'}
          </Cifra>
          <Lista
            de={cuentas}
            alto={48}
            clave={(c) => c.id}
            enlace={{ a: '/cuentas', texto: 'Ver cuentas' }}
            fila={(c) => (
              <Link to={`/cuentas/${c.id}`}>
                <Icono icono="bank" color={c.color ?? '#2f81f7'} />
                <span className={s.texto}><span>{c.nombreCuenta}</span></span>
                <span className={s.valor}><b style={{ color: colorCifra('saldo', c.saldo) }}>{formatEur(c.saldo)}</b></span>
              </Link>
            )}
          />
        </>
      )}
    </WidgetFrame>
  )
}
