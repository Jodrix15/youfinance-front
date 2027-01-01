import { Navigate, NavLink, useParams } from 'react-router-dom'
import Debo from '@/components/deudas/Debo'
import MeDeben from '@/components/deudas/MeDeben'
import Cabecera from '@/components/layout/Cabecera'
import { totalMeDeben } from '@/components/deudas/prestamos'
import { usePrestamos, useResumenDeuda } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'

/** Lo que se debe y lo que te deben, cada uno en su pestaña. */
export default function Deudas() {
  const { vista } = useParams()
  const debo = useResumenDeuda()
  const meDeben = usePrestamos()
  if (vista && vista !== 'me-deben') return <Navigate to="/deudas" replace />
  return (
    <div className="pantalla-fija">
      <Cabecera pestanas={(
        <nav aria-label="Deudas">
          <NavLink to="/deudas" end>
            Debo {debo.data && <small>{formatEur(Number(debo.data.totalPendiente))}</small>}
          </NavLink>
          <NavLink to="/deudas/me-deben">
            Me deben {meDeben.data && <small>{formatEur(totalMeDeben(meDeben.data))}</small>}
          </NavLink>
        </nav>
      )} />
      {vista ? <MeDeben /> : <Debo />}
    </div>
  )
}
