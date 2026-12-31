import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/** Lo que se arrastra: una categoría, o un grupo entero. */
export type Pieza = { clase: 'categoria' | 'grupo'; id: number }
export interface Seccion {
  /** null = las categorías sin grupo, siempre al final. */
  grupoId: number | null
  categorias: number[]
}

const insertar = <T,>(xs: T[], pos: number, x: T) => [...xs.slice(0, pos), x, ...xs.slice(pos)]
const sin = (secciones: Seccion[], id: number) =>
  secciones.map((x) => ({ ...x, categorias: x.categorias.filter((c) => c !== id) }))

export function ponerCategoria(secciones: Seccion[], id: number, grupoId: number | null, pos: number): Seccion[] {
  return sin(secciones, id).map((x) =>
    x.grupoId === grupoId ? { ...x, categorias: insertar(x.categorias, pos, id) } : x,
  )
}

export function ponerGrupo(secciones: Seccion[], id: number, pos: number): Seccion[] {
  const pieza = secciones.find((x) => x.grupoId === id)
  if (!pieza) return secciones
  const grupos = secciones.filter((x) => x.grupoId !== null && x.grupoId !== id)
  return [...insertar(grupos, pos, pieza), ...secciones.filter((x) => x.grupoId === null)]
}

/** Un paso arriba (-1) o abajo (1) con el teclado. Una categoría salta de grupo al llegar al borde. */
export function mover(secciones: Seccion[], pieza: Pieza, paso: -1 | 1): Seccion[] {
  if (pieza.clase === 'grupo') {
    const pos = secciones.findIndex((x) => x.grupoId === pieza.id) + paso
    const grupos = secciones.filter((x) => x.grupoId !== null).length
    return pos < 0 || pos >= grupos ? secciones : ponerGrupo(secciones, pieza.id, pos)
  }
  const i = secciones.findIndex((x) => x.categorias.includes(pieza.id))
  if (i < 0) return secciones
  const pos = secciones[i].categorias.indexOf(pieza.id) + paso
  if (pos >= 0 && pos < secciones[i].categorias.length)
    return ponerCategoria(secciones, pieza.id, secciones[i].grupoId, pos)
  const otra = secciones[i + paso]
  if (!otra) return secciones
  return ponerCategoria(secciones, pieza.id, otra.grupoId, paso > 0 ? 0 : otra.categorias.length)
}

/** Dónde queda la pieza con el puntero en (x, y), según las marcas data-* de la lista. */
function alPasarPor(raiz: HTMLElement, secciones: Seccion[], pieza: Pieza, x: number, y: number): Seccion[] {
  const debajo = document.elementFromPoint(x, y)
  const caja = debajo?.closest<HTMLElement>('[data-seccion]')
  if (!debajo || !caja || !raiz.contains(caja)) return secciones
  const mitad = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    return y > r.top + r.height / 2 ? 1 : 0
  }
  const grupoId = caja.dataset.seccion === '' ? null : Number(caja.dataset.seccion)

  if (pieza.clase === 'grupo') {
    if (grupoId === null || grupoId === pieza.id) return secciones
    const otros = secciones.filter((s) => s.grupoId !== null && s.grupoId !== pieza.id)
    return ponerGrupo(secciones, pieza.id, otros.findIndex((s) => s.grupoId === grupoId) + mitad(caja))
  }
  const fila = debajo.closest<HTMLElement>('[data-categoria]')
  const otras = secciones.find((s) => s.grupoId === grupoId)?.categorias.filter((c) => c !== pieza.id) ?? []
  if (!fila) {
    // En el título o en un hueco: solo cuenta para entrar en ese grupo.
    if (secciones.find((s) => s.grupoId === grupoId)?.categorias.includes(pieza.id)) return secciones
    return ponerCategoria(secciones, pieza.id, grupoId, mitad(caja) ? otras.length : 0)
  }
  const id = Number(fila.dataset.categoria)
  if (id === pieza.id) return secciones
  return ponerCategoria(secciones, pieza.id, grupoId, otras.indexOf(id) + mitad(fila))
}

const iguales = (a: Seccion[], b: Seccion[]) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Arrastrar para ordenar, con ratón o con el dedo. La lista se recoloca mientras
 * se arrastra y se guarda al soltar; Escape la deja como estaba.
 */
export function useArrastre(secciones: Seccion[], onSoltar: (nuevas: Seccion[]) => void) {
  const raiz = useRef<HTMLDivElement>(null)
  const [estado, setEstado] = useState<{ pieza: Pieza; orden: Seccion[] } | null>(null)
  const ultimo = useRef({ secciones, onSoltar, orden: secciones })
  useEffect(() => {
    ultimo.current.secciones = secciones
    ultimo.current.onSoltar = onSoltar
  })
  const pieza = estado?.pieza

  // En la ventana y no en el tirador: al cambiar de grupo, la fila se crea de nuevo.
  useEffect(() => {
    if (!pieza) return
    const u = ultimo.current
    function alMover(e: PointerEvent) {
      e.preventDefault()
      const margen = 60
      if (e.clientY < margen) window.scrollBy(0, -12)
      else if (e.clientY > window.innerHeight - margen) window.scrollBy(0, 12)
      if (!raiz.current) return
      const orden = alPasarPor(raiz.current, u.orden, pieza!, e.clientX, e.clientY)
      if (iguales(orden, u.orden)) return
      u.orden = orden
      setEstado({ pieza: pieza!, orden })
    }
    function soltar() {
      setEstado(null)
      if (!iguales(u.orden, u.secciones)) u.onSoltar(u.orden)
    }
    const cancelar = () => setEstado(null)
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && cancelar()
    window.addEventListener('pointermove', alMover)
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', cancelar)
    window.addEventListener('keydown', alTeclear)
    return () => {
      window.removeEventListener('pointermove', alMover)
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', cancelar)
      window.removeEventListener('keydown', alTeclear)
    }
  }, [pieza])

  function empezar(e: ReactPointerEvent<HTMLElement>, p: Pieza) {
    if (e.button !== 0) return
    // En táctil el navegador deja el puntero atado al tirador, que puede desaparecer.
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    ultimo.current.orden = secciones
    setEstado({ pieza: p, orden: secciones })
  }

  return { raiz, empezar, orden: estado?.orden ?? secciones, arrastrando: pieza }
}
