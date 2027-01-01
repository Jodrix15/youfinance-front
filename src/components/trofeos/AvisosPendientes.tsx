import { useEffect, useRef, useState } from 'react'
import { useAvisosVistos, useTrofeos } from '@/hooks/useFinance'
import type { AvisosTrofeos } from '@/types/api'
import AvisoTrofeos from './AvisoTrofeos'
import { hayAvisos } from './comun'

/** Nada a medias: ni una ventana abierta, ni un formulario en el panel, ni un campo con el foco. */
function sinNadaAMedias() {
  const foco = document.activeElement
  return (
    !document.hidden &&
    !document.querySelector('[aria-modal="true"], [role="dialog"] form, [role="dialog"] input') &&
    !foco?.matches('input, textarea, select, [contenteditable="true"]')
  )
}

/** Enseña lo que se acaba de conseguir, cuando no interrumpe, y lo da por visto al cerrarlo. */
export default function AvisosPendientes() {
  const { data } = useTrofeos()
  const vistos = useAvisosVistos()
  const [aviso, setAviso] = useState<AvisosTrofeos | null>(null)
  // Si no se puede guardar que se ha visto, al menos no se repite hasta volver a entrar.
  const ya = useRef({ trofeos: new Set<string>(), nivel: 0 })

  useEffect(() => {
    if (!data || aviso) return
    const { avisos } = data
    const pendiente: AvisosTrofeos = {
      ...avisos,
      trofeos: avisos.trofeos.filter((c) => !ya.current.trofeos.has(c)),
      nivelAntes: Math.min(avisos.nivelAhora, Math.max(avisos.nivelAntes, ya.current.nivel)),
    }
    if (!hayAvisos(pendiente)) return
    const espera = setInterval(() => {
      if (sinNadaAMedias()) setAviso(pendiente)
    }, 600)
    return () => clearInterval(espera)
  }, [data, aviso])

  if (!data || !aviso) return null
  return (
    <AvisoTrofeos
      aviso={aviso}
      datos={data}
      onClose={() => {
        aviso.trofeos.forEach((c) => ya.current.trofeos.add(c))
        ya.current.nivel = Math.max(ya.current.nivel, aviso.nivelAhora)
        setAviso(null)
        vistos.mutate({ trofeos: aviso.trofeos, nivel: aviso.nivelAhora })
      }}
    />
  )
}
