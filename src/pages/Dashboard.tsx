import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import GridLayout, { type Layout } from 'react-grid-layout'
import { useQueryClient } from '@tanstack/react-query'
import Personalizar from '@/components/widgets/Personalizar'
import { MarcoContext } from '@/components/widgets/marco'
import {
  WIDGET_MAP,
  colocarAlFinal,
  defaultLayout,
  defaultVisible,
} from '@/components/widgets/registry'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import {
  useDashboardConfig,
  useGuardarDashboardConfig,
} from '@/hooks/useFinance'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { toast } from '@/lib/notify'
import type { HuecoCabecera } from '@/components/layout/AppShell'
import w from '@/components/widgets/Widgets.module.css'
import s from './Dashboard.module.css'

// La config vive en el backend por usuario. localStorage se usa solo como caché
// para pintar al instante mientras llega la respuesta del servidor; se namespacea
// por username para no mostrar la config de otro usuario en un navegador compartido.
const cacheKeys = (username: string) => ({
  layout: `jodrix.dashboard.layout.${username}`,
  visible: `jodrix.dashboard.visible.${username}`,
})

function loadLayout(username: string): Layout[] {
  try {
    const raw = localStorage.getItem(cacheKeys(username).layout)
    if (raw) return JSON.parse(raw) as Layout[]
  } catch {
    /* ignore */
  }
  return defaultLayout()
}

function loadVisible(username: string): string[] {
  try {
    const raw = localStorage.getItem(cacheKeys(username).visible)
    if (raw) return JSON.parse(raw) as string[]
  } catch {
    /* ignore */
  }
  return defaultVisible()
}

export default function Dashboard() {
  const { user } = useAuth()
  // Puede ser undefined en el primer render, antes de que AuthContext hidrate
  // el perfil. NO usamos un placeholder ('anon'): guardar con un usuario a medio
  // resolver es justo lo que pisaba la config real al reentrar.
  const username = user?.username

  const [layout, setLayout] = useState<Layout[]>(() =>
    username ? loadLayout(username) : defaultLayout(),
  )
  const [visible, setVisible] = useState<string[]>(() =>
    username ? loadVisible(username) : defaultVisible(),
  )
  const [personalizar, setPersonalizar] = useState(false)

  const configQuery = useDashboardConfig(username)
  const guardar = useGuardarDashboardConfig()
  const queryClient = useQueryClient()

  // Medimos el ancho del contenedor antes de pintar (useLayoutEffect) y solo
  // entonces montamos la rejilla con ese ancho. Así evitamos el reflow de
  // WidthProvider (que monta con 1280 por defecto y recoloca al medir), que era
  // lo que hacía "saltar" la gráfica al volver a la sección.
  const gridRef = useRef<HTMLDivElement>(null)
  const [gridWidth, setGridWidth] = useState(0)
  useLayoutEffect(() => {
    const el = gridRef.current
    if (!el) return
    const measure = () => setGridWidth(el.offsetWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Usuario para el que la config ya está hidratada (cache local + respuesta del
  // backend). Mientras no coincida con `username`, no se guarda nada.
  const hydratedUserRef = useRef<string | null>(null)
  // Serialización de la última config conocida como "ya guardada" (la que vino
  // del servidor/caché). Solo persistimos si el estado difiere de esto.
  const lastSavedRef = useRef<string>('')

  // Hidratación: al cambiar de usuario o al resolver su consulta, cargamos la
  // config de ESE usuario (primero caché para pintar ya, luego backend).
  useEffect(() => {
    if (!username) return

    // Cambio de usuario (o primer montaje): pinta desde la caché al instante y
    // bloquea el guardado hasta terminar de hidratar a este usuario.
    if (hydratedUserRef.current !== username) {
      hydratedUserRef.current = null
      const cachedL = loadLayout(username)
      const cachedV = loadVisible(username)
      setLayout(cachedL)
      setVisible(cachedV)
      lastSavedRef.current = JSON.stringify({ layout: cachedL, visible: cachedV })
    }

    if (configQuery.isLoading) return

    const cfg = configQuery.data
    if (cfg && Array.isArray(cfg.layout) && Array.isArray(cfg.visible)) {
      setLayout(cfg.layout as Layout[])
      setVisible(cfg.visible)
      lastSavedRef.current = JSON.stringify({
        layout: cfg.layout,
        visible: cfg.visible,
      })
    }
    // Ya hidratado para este usuario: a partir de aquí se puede guardar.
    hydratedUserRef.current = username
  }, [username, configQuery.isLoading, configQuery.data])

  // Guardado con debounce. Solo si (a) ya hidratamos a este usuario y (b) la
  // config difiere de la última conocida: así nunca se persisten los defaults ni
  // la config de otro usuario durante una transición de sesión.
  useEffect(() => {
    if (!username || hydratedUserRef.current !== username) return

    const serialized = JSON.stringify({ layout, visible })
    if (serialized === lastSavedRef.current) return

    const keys = cacheKeys(username)
    const t = setTimeout(() => {
      localStorage.setItem(keys.layout, JSON.stringify(layout))
      localStorage.setItem(keys.visible, JSON.stringify(visible))
      lastSavedRef.current = serialized
      // Sincroniza la caché de React Query para que, al volver a la sección
      // dentro del staleTime, la query devuelva la config nueva (no la antigua).
      queryClient.setQueryData(['dashboardConfig', username], { layout, visible })
      guardar.mutate({ layout, visible })
    }, 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, visible, username])

  // Guardado inmediato al salir de la sección. Si mueves un widget y navegas
  // antes de que salte el debounce (800 ms), al desmontarse se cancelaba el
  // temporizador y el cambio se perdía. Este "flush" persiste lo pendiente.
  const flushRef = useRef<() => void>(() => {})
  flushRef.current = () => {
    if (!username || hydratedUserRef.current !== username) return
    const serialized = JSON.stringify({ layout, visible })
    if (serialized === lastSavedRef.current) return
    const keys = cacheKeys(username)
    localStorage.setItem(keys.layout, JSON.stringify(layout))
    localStorage.setItem(keys.visible, JSON.stringify(visible))
    lastSavedRef.current = serialized
    queryClient.setQueryData(['dashboardConfig', username], { layout, visible })
    guardar.mutate({ layout, visible })
  }
  useEffect(() => () => flushRef.current(), [])

  const visibleLayout = useMemo(
    () =>
      layout
        .filter((l) => visible.includes(l.i) && WIDGET_MAP[l.i])
        // El mínimo es el de ahora, no el que se guardó; si ya era más pequeño, se respeta.
        .map((l) => (WIDGET_MAP[l.i].altoFijo ? { ...l, h: WIDGET_MAP[l.i].h, maxH: WIDGET_MAP[l.i].h } : l))
        .map((l) => ({ ...l, minW: Math.min(l.w, WIDGET_MAP[l.i].minW), minH: Math.min(l.h, WIDGET_MAP[l.i].minH) })),
    [layout, visible],
  )

  /** Aviso con «Deshacer», que deja los widgets como estaban. */
  function avisar(texto: string) {
    const antes = { layout, visible }
    toast(
      (aviso) => (
        <span className={s.aviso}>
          {texto}
          <button
            type="button"
            className={w.enlace}
            onClick={() => {
              setLayout(antes.layout)
              setVisible(antes.visible)
              toast.dismiss(aviso.id)
            }}
          >
            {t('dashboard.undo')}
          </button>
        </span>
      ),
      // Uno solo: deshacer uno anterior se llevaría por delante lo de después.
      { id: 'dashboard', duration: 7000 },
    )
  }

  function hideWidget(id: string) {
    avisar(t('dashboard.hidden', { name: t(`widgets.${id}`) }))
    setVisible((v) => v.filter((x) => x !== id))
  }

  function addWidget(id: string) {
    toast.dismiss('dashboard')
    setVisible((v) => (v.includes(id) ? v : [...v, id]))
    setLayout((prev) => {
      const aLaVista = prev.filter((l) => l.i !== id && visible.includes(l.i))
      return [...prev.filter((l) => l.i !== id), colocarAlFinal(aLaVista, id)]
    })
    requestAnimationFrame(() => document.getElementById(`widget-${id}`)?.scrollIntoView({ block: 'center' }))
  }

  function usarRecomendada() {
    avisar(t('dashboard.recommendedDone'))
    setLayout(defaultLayout())
    setVisible(defaultVisible())
  }

  // En móvil se apilan en una columna (sin mover ni cambiar de tamaño), en el
  // orden en que se leen en el ordenador.
  const isMobile = useIsMobile()
  const { t } = useTranslation()
  const apilados = useMemo(() => [...visibleLayout].sort((a, b) => a.y - b.y || a.x - b.x), [visibleLayout])

  const pintar = (id: string) => {
    const { component: Comp, seccion } = WIDGET_MAP[id]
    return (
      <MarcoContext.Provider
        value={{
          titulo: t(`widgets.${id}`),
          destino: { ruta: `/${seccion}`, nombre: t(`nav.${seccion}`) },
          onOcultar: () => hideWidget(id),
        }}
      >
        <Comp />
      </MarcoContext.Provider>
    )
  }

  // Al soltar un widget cogido por un enlace, el clic que llega después no navega.
  const moviendo = useRef(false)
  const cogidoEn = useRef([0, 0])

  // El botón va en la cabecera de la sección, que es de AppShell.
  const hueco = useOutletContext<HuecoCabecera | undefined>()?.hueco
  const boton = (
    <button type="button" className={s.btn} aria-expanded={personalizar} onClick={() => setPersonalizar((v) => !v)}>
      {t('dashboard.customize')}
    </button>
  )

  return (
    <div className="pantalla-fija">
      {hueco === undefined ? boton : hueco && createPortal(boton, hueco)}

      <div className={`pantalla-scroll ${s.zona}`}>
        {visibleLayout.length === 0 ? (
          <p className={w.nada} style={{ padding: '60px 0' }}>{t('dashboard.empty')}</p>
        ) : isMobile ? (
          <div className={w.pila}>
            {apilados.map((l) => <div key={l.i} id={`widget-${l.i}`}>{pintar(l.i)}</div>)}
          </div>
        ) : null}
        <div
          ref={gridRef}
          className={s.rejilla}
          onClickCapture={(e) => {
            if (!moviendo.current) return
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          {!isMobile && gridWidth > 0 && visibleLayout.length > 0 && (
            <GridLayout
              className="layout"
              width={gridWidth}
              layout={visibleLayout}
              cols={12}
              rowHeight={30}
              margin={[14, 14]}
              containerPadding={[0, 0]}
              isDraggable
              isResizable
              resizeHandles={['se']}
              draggableHandle=".widget-drag-handle"
              draggableCancel=".widget-no-drag"
              onDragStart={(_l, _a, _n, _p, e) => { cogidoEn.current = [e.clientX, e.clientY] }}
              onDrag={(_l, _a, _n, _p, e) => {
                // Un clic con el pulso movido sigue siendo un clic.
                const [x, y] = cogidoEn.current
                if (Math.hypot(e.clientX - x, e.clientY - y) > 5) moviendo.current = true
              }}
              onDragStop={() => { setTimeout(() => { moviendo.current = false }, 50) }}
              onLayoutChange={(next) => {
                // Salvaguarda: si llega un layout vacío pero hay widgets visibles
                // (p.ej. un render transitorio sin hijos), lo ignoramos para no borrar
                // la configuración del usuario.
                if (next.length === 0 && visible.length > 0) return
                // Fusiona el layout de los visibles con las posiciones guardadas de los ocultos.
                setLayout((prev) => {
                  const hiddenLayouts = prev.filter((l) => !visible.includes(l.i))
                  return [...next, ...hiddenLayouts]
                })
              }}
            >
              {visibleLayout.map((l) => <div key={l.i} id={`widget-${l.i}`}>{pintar(l.i)}</div>)}
            </GridLayout>
          )}
        </div>
      </div>

      {personalizar && (
        <Personalizar
          visibles={visible}
          onCambiar={(id, ver) => (ver ? addWidget(id) : hideWidget(id))}
          onRecomendada={usarRecomendada}
          onClose={() => setPersonalizar(false)}
        />
      )}
    </div>
  )
}
