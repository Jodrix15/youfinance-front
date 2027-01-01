import { Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { financeApi, huchasApi, prestamosApi } from '@/lib/finance'
import { useLogros } from '@/hooks/useFinance'
import { notifyOk } from '@/lib/notify'
import { mayuscula } from '@/lib/recurrentes'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import PullToRefresh from '@/components/ui/PullToRefresh'
import MovimientoModal from '@/components/cuentas/MovimientoModal'
import Buscador from './Buscador'
import Topbar from './Topbar'
import s from './AppShell.module.css'

/** Sitio a la derecha del título de la sección, para el botón de la página. */
export interface HuecoCabecera {
  hueco: HTMLElement | null
}

export default function AppShell() {
  const [hueco, setHueco] = useState<HTMLElement | null>(null)
  const queryClient = useQueryClient()
  const { t, i18n } = useTranslation()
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

  // Título + subtítulo de cada sección para el encabezado global. Las rutas no
  // listadas (p. ej. el detalle de una cuenta) conservan su propia cabecera.
  const pageMeta: Record<string, { title: string; subtitle: string }> = {
    '/': {
      title: t('dashboard.title'),
      subtitle: mayuscula(new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())),
    },
    '/movimientos': {
      title: t('nav.movimientos'),
      subtitle: 'Todo lo que entra y sale. Pulsa lo que quieras cambiar.',
    },
    '/cuentas': {
      title: t('nav.cuentas'),
      subtitle: 'Lo que tienes y lo que debes. Pulsa una cuenta para ver su detalle.',
    },
    '/huchas': {
      title: t('nav.huchas'),
      subtitle: 'Dinero apartado para algo dentro de tus cuentas. Su saldo no cambia.',
    },
    '/ingresos': {
      title: t('nav.ingresos'),
      subtitle: 'De dónde proviene tu dinero, clasificado por esfuerzo',
    },
    '/recurrentes': {
      title: t('nav.recurrentes'),
      subtitle: 'Lo que pagas cada mes y cada año, y cuándo te toca',
    },
    '/deudas': {
      title: t('nav.deudas'),
      subtitle: 'Lo que debes y lo que te deben',
    },
    '/inversiones': {
      title: t('nav.inversiones'),
      subtitle: 'Controla en qué categorías estás invirtiendo y su rentabilidad',
    },
    '/presupuestos': {
      title: t('nav.presupuestos'),
      subtitle: 'Reparte tu dinero por partidas y compáralo con el gasto real',
    },
    '/ajustes': {
      title: t('menu.settings'),
      subtitle: 'Gestiona tu perfil y la configuración de la cuenta',
    },
  }
  // Las pestañas tienen dirección propia, pero comparten encabezado.
  const meta = pageMeta[pathname.replace(/^(\/recurrentes|\/deudas)\/.*/, '$1')]

  // Evalúa logros al entrar y avisa con un toast de los recién desbloqueados.
  const { data: logros } = useLogros()
  useEffect(() => {
    const nuevos = (logros ?? []).filter((l) => l.nuevo)
    nuevos.forEach((l) =>
      notifyOk(
        t('logros.unlockedToast', {
          icon: l.icono,
          name: t(`logros.items.${l.codigo}.nombre`, l.nombre),
        }),
      ),
    )
    // Al desbloquear un logro cambia la XP; refresca el rango de la barra lateral.
    if (nuevos.length > 0) {
      queryClient.invalidateQueries({ queryKey: ['rango'] })
    }
  }, [logros, t, queryClient])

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
        {meta && (
          <header className={s.pageHeader}>
            <div>
              <h1 className={s.pageTitle}>{meta.title}</h1>
              <p className={s.pageSubtitle}>{meta.subtitle}</p>
            </div>
            <div ref={setHueco} />
          </header>
        )}
        <div className={s.mainInner}>
          <ErrorBoundary>
            <Suspense fallback={<div style={{ padding: 24, color: 'var(--tx2)' }}>Cargando…</div>}>
              <Outlet context={{ hueco } satisfies HuecoCabecera} />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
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
