import Modal from '@/components/ui/Modal'
import { useUsarCuentaParaHuchas } from '@/hooks/useFinance'
import { formatEur } from '@/lib/format'
import { notifyError } from '@/lib/notify'
import type { ResumenHuchas } from '@/types/api'
import { IconoCuenta, Opcion } from './campos'
import s from './Huchas.module.css'

/** Qué cuentas cuentan como dinero disponible para las huchas. */
export default function CuentasModal({ resumen, onClose }: { resumen: ResumenHuchas; onClose: () => void }) {
  const usar = useUsarCuentaParaHuchas()
  return (
    <Modal open onClose={onClose} maxWidth={520} title="Cuentas para tus huchas" footer={<button type="button" className={s.btn} onClick={onClose}>Listo</button>}>
      <p className={s.nota}>El dinero libre de las que actives cuenta como disponible para tus huchas.</p>
      {resumen.cuentas.map((c) => {
        const n = resumen.huchas.filter((h) => h.cuentaId === c.id && !h.archivadaEl).length
        return (
          <Opcion
            key={c.id}
            icono={<IconoCuenta />}
            titulo={c.nombre}
            detalle={`${formatEur(Number(c.libre))} libres${n ? ` · ${n} ${n === 1 ? 'hucha' : 'huchas'}. Para quitarla, archívalas antes.` : ''}`}
            valor={c.paraHuchas}
            disabled={n > 0 || usar.isPending}
            onChange={(v) => usar.mutate({ id: c.id, usar: v }, { onError: (e) => notifyError(e) })}
          />
        )
      })}
    </Modal>
  )
}
