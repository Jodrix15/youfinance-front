import { lazy, Suspense, type ReactElement } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { setActiveCurrency, setImportesOcultos } from '@/lib/format'
import { useImportesOcultos } from '@/lib/privacidad'
import i18n, { normalizarIdioma } from '@/i18n'
import AppShell from '@/components/layout/AppShell'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import Login from '@/pages/Login'

// Páginas cargadas bajo demanda (code-splitting): reducen el bundle
// inicial; el Suspense/ErrorBoundary del AppShell cubre su carga.
const Portada = lazy(() => import('@/pages/Portada'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Inversiones = lazy(() => import('@/pages/Inversiones'))
const Deudas = lazy(() => import('@/pages/Deudas'))
const Recurrentes = lazy(() => import('@/pages/Recurrentes'))
const Cuentas = lazy(() => import('@/pages/Cuentas'))
const CuentaFicha = lazy(() => import('@/pages/CuentaFicha'))
const Movimientos = lazy(() => import('@/pages/Movimientos'))
const ImportarMovimientos = lazy(() => import('@/pages/ImportarMovimientos'))
const Huchas = lazy(() => import('@/pages/Huchas'))
const HuchaFicha = lazy(() => import('@/pages/HuchaFicha'))
const Ingresos = lazy(() => import('@/pages/Ingresos'))
const Presupuestos = lazy(() => import('@/pages/Presupuestos'))
const Categoria = lazy(() => import('@/pages/Categoria'))
const Ajustes = lazy(() => import('@/pages/Ajustes'))
const Incidencias = lazy(() => import('@/pages/Incidencias'))
const Trofeos = lazy(() => import('@/pages/Trofeos'))

/** La ficha de una cuenta de inversión ahora se abre en el panel de Inversiones. */
function ACuentaDeInversion() {
  return <Navigate to={`/inversiones?cuenta=${useParams().id}`} replace />
}

function RequireAuth({ children }: { children: ReactElement }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

function RequireAdmin({ children }: { children: ReactElement }) {
  const { user } = useAuth()
  return user?.role === 'ROLE_ADMIN' ? children : <Navigate to="/" replace />
}

export default function App() {
  const { isAuthenticated, user } = useAuth()
  const ocultos = useImportesOcultos()

  // Fija la moneda con la que se formatean los importes en toda la app antes de
  // renderizar las páginas hijas. Al cambiarla en Ajustes, applyProfile actualiza
  // el usuario y App vuelve a renderizar, propagando el nuevo símbolo a todas
  // las vistas montadas.
  setActiveCurrency(user?.moneda ?? 'EUR')
  // Igual con los importes ocultos. La portada, con datos de muestra, no se tapa.
  setImportesOcultos(isAuthenticated && ocultos)

  // Sincroniza el idioma de la interfaz con la preferencia del usuario.
  const idioma = normalizarIdioma(user?.idioma)
  if (i18n.language !== idioma) i18n.changeLanguage(idioma)

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      {/* Sin sesión, la raíz es la página pública; con sesión, el dashboard. */}
      {!isAuthenticated && (
        <Route
          path="/"
          element={
            <ErrorBoundary>
              <Suspense fallback={null}>
                <Portada />
              </Suspense>
            </ErrorBoundary>
          }
        />
      )}
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/movimientos" element={<Movimientos />} />
        <Route path="/cuentas" element={<Cuentas />} />
        <Route path="/cuentas/:id" element={<CuentaFicha />} />
        <Route path="/importar" element={<ImportarMovimientos />} />
        <Route path="/huchas" element={<Huchas />} />
        <Route path="/huchas/deudas" element={<Navigate to="/deudas" replace />} />
        <Route path="/huchas/:id" element={<HuchaFicha />} />
        <Route path="/ingresos" element={<Ingresos />} />
        <Route path="/recurrentes/:vista?" element={<Recurrentes />} />
        <Route path="/suscripciones" element={<Navigate to="/recurrentes/suscripciones" replace />} />
        <Route path="/deudas/:vista?" element={<Deudas />} />
        <Route path="/inversiones" element={<Inversiones />} />
        <Route path="/inversiones/cuentas/:id" element={<ACuentaDeInversion />} />
        <Route path="/presupuestos" element={<Presupuestos />} />
        <Route path="/categorias/:id" element={<Categoria />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/trofeos" element={<Trofeos />} />
        <Route path="/logros" element={<Navigate to="/trofeos" replace />} />
        <Route
          path="/incidencias"
          element={
            <RequireAdmin>
              <Incidencias />
            </RequireAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
