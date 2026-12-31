import { useState, type FormEvent } from 'react'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import Skeleton from '@/components/ui/Skeleton'
import { useCorregirValores, useValoresPorMes } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import type { ValorMes, ValorMesGuardado } from '@/types/api'
import s from '@/pages/Cuentas.module.css'

const FORM_ID = 'form-meses'

/** El valor apuntado ese mes; uno heredado del mes anterior solo se enseña de fondo. */
const propio = (m: ValorMesGuardado) => (m.valor == null || m.heredado ? null : Number(m.valor))

interface Props {
  clave: string
  nombre: string
  onClose: () => void
}

/** Cuánto valían las posiciones de una cuenta al acabar cada mes. Se monta al abrirse. */
export default function CorregirMesesModal({ clave, nombre, onClose }: Props) {
  const { data, isError, error } = useValoresPorMes(clave)
  const guardar = useCorregirValores()
  /** Solo lo que se ha tocado: el resto no se envía. */
  const [escrito, setEscrito] = useState<Record<string, string>>({})

  const cambios: ValorMes[] = (data ?? []).flatMap((m) => {
    const texto = escrito[m.mes]
    if (texto === undefined) return []
    const valor = texto.trim() === '' ? null : Number(texto.replace(',', '.'))
    return valor === propio(m) ? [] : [{ mes: m.mes, valor }]
  })
  const mal = cambios.some((m) => m.valor != null && (Number.isNaN(m.valor) || m.valor < 0))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (mal || cambios.length === 0) return
    try {
      await guardar.mutateAsync({ clave, meses: cambios })
      notifyOk('Valores guardados')
      onClose()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={520}
      title={`Meses pasados de ${nombre}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={guardar.isPending}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={s.btn} disabled={guardar.isPending || mal || cambios.length === 0}>
            {guardar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <p className={s.notaArriba}>
        Lo que valían tus posiciones el último día de cada mes, sin contar el efectivo. Deja en blanco lo que no sepas.
      </p>
      {isError ? (
        <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
      ) : !data ? (
        <Skeleton height={260} />
      ) : (
        <form id={FORM_ID} onSubmit={enviar} noValidate className={s.meses}>
          {[...data].reverse().map((m) => {
            const [anio, mes] = m.mes.split('-').map(Number)
            return (
              <div key={m.mes} className={s.campo}>
                <label htmlFor={`mes-${m.mes}`}>{mayuscula(MESES_LARGOS[mes - 1])} {anio}</label>
                <MoneyInput
                  id={`mes-${m.mes}`}
                  step="0.01"
                  min="0"
                  placeholder={m.valor == null ? 'Sin dato' : `Como antes: ${formatEur(Number(m.valor))}`}
                  value={escrito[m.mes] ?? String(propio(m) ?? '')}
                  onChange={(e) => setEscrito((v) => ({ ...v, [m.mes]: e.target.value }))}
                />
              </div>
            )
          })}
        </form>
      )}
      {mal && <div className={s.fieldError}>Los valores no pueden ser negativos.</div>}
    </Modal>
  )
}
