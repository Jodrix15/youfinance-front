import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useEliminarInversion } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import type { InversionResponse } from '@/types/api'
import { nombreActivo } from './common'

/** Confirmación y borrado de una posición. */
export function useBorrarPosicion() {
  const confirm = useConfirm()
  const eliminar = useEliminarInversion()
  async function borrar(inv: InversionResponse) {
    const ok = await confirm({
      title: 'Eliminar inversión',
      message: (
        <>
          ¿Seguro que quieres eliminar la inversión <strong>{nombreActivo(inv)}</strong>? No se puede
          deshacer.
          {inv.cuentaId && (
            <> Los movimientos de efectivo que ya generó en {inv.cuentaNombre} se mantienen.</>
          )}
        </>
      ),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return false
    try {
      await eliminar.mutateAsync(inv.id)
      notifyOk('Inversión eliminada')
      return true
    } catch (err) {
      notifyError(err)
      return false
    }
  }
  return { borrar, isPending: eliminar.isPending }
}
