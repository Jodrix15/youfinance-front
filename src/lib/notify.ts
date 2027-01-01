import toast, { type ToastPosition } from 'react-hot-toast'
import { apiErrorMessage } from '@/lib/api'

/** Toast de éxito con el estilo tematizado global. `position`, si en su sitio taparía algo. */
export function notifyOk(message: string, position?: ToastPosition) {
  return toast.success(message, { position })
}

/** Toast de error. Acepta un mensaje o un error de API (lo formatea solo). */
export function notifyError(err: unknown, fallback = 'Ha ocurrido un error') {
  const msg = typeof err === 'string' ? err : apiErrorMessage(err) || fallback
  return toast.error(msg)
}

export { default as toast } from 'react-hot-toast'
