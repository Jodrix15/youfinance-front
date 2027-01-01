import { useEffect, useRef, useState } from 'react'
import { useConfirm } from '@/components/ui/ConfirmProvider'

export interface Vista {
  id: number
  editar?: boolean
}

/** Lo que hay abierto en el panel de al lado: avisa si hay cambios sin guardar y lleva el foco. */
export function usePanel() {
  const confirm = useConfirm()
  const [vista, setVista] = useState<Vista | null>(null)
  // Hay algo escrito sin guardar en el panel.
  const sucio = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const abridor = useRef<HTMLElement | null>(null)

  // Al cambiar lo que enseña el panel, el foco entra en él.
  const clave = vista && `${vista.id}-${vista.editar ? 'editar' : 'ver'}`
  useEffect(() => {
    if (!clave) return
    const campo = panel.current?.querySelector<HTMLElement>('form input')
    ;(campo ?? panel.current?.querySelector<HTMLElement>('[role="dialog"]'))?.focus({ preventScroll: true })
  }, [clave])

  async function ir(v: Vista | null, guardado = false) {
    if (sucio.current && !guardado && !(await confirm({
      title: 'Cambios sin guardar',
      message: '¿Salir sin guardar lo que has escrito?',
      confirmText: 'Salir sin guardar',
      cancelText: 'Seguir editando',
    }))) return
    sucio.current = false
    if (!vista) abridor.current = document.activeElement as HTMLElement | null
    setVista(v)
    if (!v) abridor.current?.focus?.({ preventScroll: true })
  }

  return { vista, ir, clave, panel, onSucio: () => { sucio.current = true } }
}
