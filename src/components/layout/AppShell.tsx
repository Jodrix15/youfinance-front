import { Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { financeApi, huchasApi, prestamosApi } from '@/lib/finance'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import PullToRefresh from '@/components/ui/PullToRefresh'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import AvisosPendientes from '@/components/trofeos/AvisosPendientes'
import Buscador from './Buscador'
import Topbar from './Topbar'
import type { HuecosCabecera } from './Cabecera'
import c from './Cabecera.module.css'
import s from './AppShell.module.css'

export default function AppShell() {
  const [titulo, setTitulo] = useState<HTMLElement | null>(null)
  const [pestanas, setPestanas] = useState<HTMLElement | null>(null)
  const [acciones, setAcciones] = useState<HTMLElement | null>(null)
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { pathname, search } = useLocation()

  // «+ Movimiento», disponible en todas las pantallas. Dentro de una cuenta, el
  // formulario se abre con esa cuenta ya elegida.
  const [nuevoMovimiento, setNuevoMovimiento] = useState(false)
  const cuentaFiltrada = pathname === '/movimientos' ? new URLSearchParams(search).get('cuenta') : null
  const cuentaAbierta = pathname.match(/^\/(?:inversiones\/)?cuentas\/(?:c-)?(\d+)/)?.[1]
    // Con varias en el filtro («1,2») no se sabe en cuál.
    ?? (/^\d+$/.test(cuentaFiltrada ?? '') ? cuentaFiltrada : null)

  // Ctrl+K abre el buscador desde cualquier pantalla, salvo con una ventana abierta:
  // irse a otro sitio perdería lo que se está escribiendo en ella.
  const [buscador, setBuscador] = useState(false)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (!document.querySelector('[aria-modal="true"]')) setBuscador(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // Título de cada sección. Las rutas que no están (la ficha de una cuenta, una
  // categoría) ponen el suyo con `Cabecera`.
  const titulos: Record<string, string> = {
    '/': t('dashboard.title'),
    '/movimientos': t('nav.movimientos'),
    '/cuentas': t('nav.cuentas'),
    '/huchas': t('nav.huchas'),
    '/ingresos': t('nav.ingresos'),
    '/recurrentes': t('nav.recurrentes'),
    '/deudas': t('nav.deudas'),
    '/inversiones': t('nav.inversiones'),
    '/presupuestos': t('nav.presupuestos'),
    '/trofeos': t('nav.trofeos'),
    '/ajustes': t('menu.settings'),
  }
  // Las pestañas tienen dirección propia, pero comparten título.
  const nombre = titulos[pathname.replace(/^(\/recurrentes|\/deudas)\/.*/, '$1')]

  // Precargamos los datos de las secciones al entrar en la zona autenticada.
  // Así, al navegar entre secciones, ya están en caché y se pinta el contenido
  // directamente en vez de mostrar el skeleton (el pestañeo al cambiar de sección).
  // Incluimos también los resúmenes/KPIs de cada sección, con las MISMAS claves
  // que usan las páginas, para que esos datos tampoco parpadeen al abrir.
  useEffect(() => {
    const jobs: Array<{ queryKey: unknown[]; queryFn: () => Promise<unknown> }> = [
      // Listas
      { queryKey: ['cuentas'], queryFn: financeApi.cuentas },
      { queryKey: ['inversiones'], queryFn: financeApi.inversiones },
      { queryKey: ['deudas'], queryFn: financeApi.deudas },
      { queryKey: ['recurrentes'], queryFn: financeApi.recurrentes },
      { queryKey: ['categorias'], queryFn: financeApi.categorias },
      { queryKey: ['movimientos'], queryFn: financeApi.movimientos },
      { queryKey: ['huchas'], queryFn: huchasApi.resumen },
      { queryKey: ['prestamos'], queryFn: prestamosApi.todos },
      { queryKey: ['patrimonio'], queryFn: financeApi.patrimonio },
      { queryKey: ['rango'], queryFn: financeApi.rango },
      // Resúmenes / KPIs
      { queryKey: ['deudaResumen'], queryFn: financeApi.deudaResumen },
      { queryKey: ['inversionResumen'], queryFn: financeApi.inversionResumen },
    ]

    for (const job of jobs) {
      queryClient.prefetchQuery({ ...job, staleTime: 30_000 })
    }
  }, [queryClient])

  // Tirar hacia abajo en móvil: marca todo como obsoleto, con lo que las
  // consultas de la pantalla actual se vuelven a pedir y el resto se refrescará
  // al entrar. No recarga la página, así que no se pierde el estado de la vista.
  const refrescar = useCallback(() => queryClient.invalidateQueries(), [queryClient])

  return (
    <div className={s.shell}>
      <PullToRefresh onRefresh={refrescar} />
      <Topbar onNuevoMovimiento={() => setNuevoMovimiento(true)} onBuscar={() => setBuscador(true)} />
      <main className={s.main}>
        <header className={c.cabecera}>
          {nombre && <h1 className={c.titulo}>{nombre}</h1>}
          <div ref={setTitulo} className={c.hueco} />
          <div ref={setPestanas} className={c.pestanas} />
          <div ref={setAcciones} className={c.acciones} />
        </header>
        <div className={s.mainInner}>
          <ErrorBoundary>
            <Suspense fallback={<div style={{ padding: 24, color: 'var(--tx2)' }}>Cargando…</div>}>
              <Outlet context={{ titulo, pestanas, acciones } satisfies HuecosCabecera} />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
      <AvisosPendientes />
      {buscador && (
        <Buscador onNuevoMovimiento={() => setNuevoMovimiento(true)} onClose={() => setBuscador(false)} />
      )}
      {nuevoMovimiento && (
        <MovimientoModal
          cuentaId={cuentaAbierta ? Number(cuentaAbierta) : undefined}
          onClose={() => setNuevoMovimiento(false)}
        />
      )}
    </div>
  )
}
