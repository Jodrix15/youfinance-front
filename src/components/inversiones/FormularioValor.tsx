import { useState, type FormEvent } from 'react'
import { useActualizarInversion } from '@/hooks/useFinance'
import { formatCantidad, formatPrecio } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { InversionResponse } from '@/types/api'
import { Campo, CampoDinero, type Fallo } from './campos'
import { num } from './common'

/**
 * Lo que vale hoy, escrito a mano. Con cantidad, lo que se guarda es el precio
 * de una unidad: el valor lo sigue calculando el back.
 */
export default function FormularioValor({ formId, posicion: p, onGuardada, onGuardando }: {
  formId: string
  posicion: InversionResponse
  onGuardada: (p: InversionResponse) => void
  onGuardando: (v: boolean) => void
}) {
  const actualizar = useActualizarInversion()
  const [valor, setValor] = useState(String(Number(p.capitalTotal)))
  const [fallo, setFallo] = useState<Fallo>(null)
  const v = num(valor)
  const cantidad = Number(p.cantidad ?? 0)
  const precio = cantidad > 0 && v > 0 ? Number((v / cantidad).toFixed(8)) : 0

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!(cantidad > 0 ? precio > 0 : v >= 0)) return setFallo({ campo: 'valor-actual', texto: 'Escribe lo que vale ahora.' })
    if (v === Number(p.capitalTotal)) return onGuardada(p)
    onGuardando(true)
    try {
      const nueva = await actualizar.mutateAsync({ id: p.id, ...(cantidad > 0 ? { precio } : { valorActual: v }) })
      notifyOk('Valor actualizado')
      onGuardada(nueva)
    } catch (error) {
      notifyError(error)
    } finally {
      onGuardando(false)
    }
  }

  return (
    <form id={formId} onSubmit={guardar} noValidate>
      <Campo id="valor-actual" etiqueta="Valor actual" fallo={fallo}
        ayuda={precio > 0
          ? `Entre ${formatCantidad(p.cantidad)}, cada unidad sale a ${formatPrecio(precio)}.`
          : 'Lo que vale hoy, según tu banco o bróker. No mueve dinero.'}>
        <CampoDinero id="valor-actual" valor={valor} fallo={fallo} onValor={(t) => { setValor(t); setFallo(null) }} />
      </Campo>
    </form>
  )
}
