import { createContext, useContext } from 'react'

/** Lo que el dashboard le da a cada widget para su marco. */
export interface Marco {
  /** Nombre del widget, ya traducido. */
  titulo: string
  /** Sección de la que salen sus datos. */
  destino?: { ruta: string; nombre: string }
  onOcultar?: () => void
}

export const MarcoContext = createContext<Marco>({ titulo: 'Widget' })
export const useMarco = () => useContext(MarcoContext)
