import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useBorrarHucha } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Hucha } from '@/types/api'

/** Pregunta y elimina una hucha. `existe` pasa a false al borrarla: que no se pida más su actividad. */
export function useEliminarHucha(alEliminar: () => void) {
  const borrar = useBorrarHucha()
  const confirm = useConfirm()

  async function eliminar(x: Hucha) {
    const ok = await confirm({
      title: 'Eliminar hucha',
      message: <>¿Eliminar <strong>{x.nombre}</strong> y su actividad? El saldo de {x.cuentaNombre} no cambia y los gastos que pagaste con ella se quedan. No se puede deshacer.</>,
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await borrar.mutateAsync(x.id)
      notifyOk('Hucha eliminada')
      alEliminar()
    } catch (e) {
      notifyError(e)
    }
  }
  return { eliminar, existe: borrar.isIdle || borrar.isError }
}
