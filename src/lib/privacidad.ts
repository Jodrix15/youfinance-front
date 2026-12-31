import { useSyncExternalStore } from 'react'

const CLAVE = 'yf-importes-ocultos'

function leer(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

let ocultos = leer()
const oyentes = new Set<() => void>()

function suscribir(fn: () => void) {
  oyentes.add(fn)
  return () => oyentes.delete(fn)
}

/** Oculta o enseña los importes en toda la app. Se recuerda en este navegador. */
export function alternarImportes() {
  ocultos = !ocultos
  try {
    localStorage.setItem(CLAVE, ocultos ? '1' : '0')
  } catch {
    // Sin persistencia (modo privado): dura hasta recargar.
  }
  oyentes.forEach((fn) => fn())
}

export function useImportesOcultos(): boolean {
  return useSyncExternalStore(suscribir, () => ocultos)
}
