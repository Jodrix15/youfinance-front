import { useBorrarMovimientos } from '@/hooks/useFinance'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { notifyError, notifyOk } from '@/lib/notify'
import { formatEur } from '@/lib/format'
import type { Movimiento } from '@/types/api'

function mensaje(movs: Movimiento[]): string {
  const partes: string[] = []
  if (movs.length === 1) {
    const m = movs[0]
    const nombre = m.descripcion || m.categoriaNombre || 'Sin descripción'
    partes.push(`${nombre}, ${formatEur(Math.abs(Number(m.importe)))}, en ${m.cuentaNombre}.`)
  } else {
    partes.push(`Se van a eliminar ${movs.length} movimientos.`)
  }
  if (movs.some((m) => m.tipoMovimiento === 'TRANSFERENCIA'))
    partes.push('Las transferencias se borran en las dos cuentas.')
  if (movs.some((m) => m.tipoMovimiento === 'INVERSION'))
    partes.push('Al borrar una aportación o una venta cambia el efectivo de la cuenta, pero no la posición.')
  if (movs.some((m) => m.deben?.length))
    partes.push('Lo que te deben sigue en «Me deben», sin enlazar.')
  const vuelven = [...new Set(movs.flatMap((m) => m.devolucionDe?.quien ?? []))]
  if (vuelven.length) partes.push(`${vuelven.join(' y ')} ${vuelven.length > 1 ? 'volverán' : 'volverá'} a deberte ese dinero.`)
  partes.push('No se puede deshacer.')
  return partes.join(' ')
}

/** Borra movimientos pidiendo confirmación. `borrar` devuelve si se han borrado. */
export function useBorrarConAviso() {
  const confirm = useConfirm()
  const eliminar = useBorrarMovimientos()

  async function borrar(movs: Movimiento[]): Promise<boolean> {
    const uno = movs.length === 1
    const ok = await confirm({
      title: uno ? '¿Eliminar este movimiento?' : `¿Eliminar ${movs.length} movimientos?`,
      message: mensaje(movs),
      confirmText: 'Eliminar',
      variant: 'danger',
    })
    if (!ok) return false
    try {
      await eliminar.mutateAsync(movs.map((m) => m.id))
      notifyOk(uno ? 'Movimiento eliminado' : `${movs.length} movimientos eliminados`)
      return true
    } catch (err) {
      notifyError(err)
      return false
    }
  }

  return { borrar, borrando: eliminar.isPending }
}
