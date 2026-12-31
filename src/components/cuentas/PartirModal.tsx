import { useState, type FormEvent } from 'react'
import { useCategorias, useCuentas, usePartirMovimiento } from '@/hooks/useFinance'
import IconButton from '@/components/ui/IconButton'
import Modal from '@/components/ui/Modal'
import MoneyInput from '@/components/ui/MoneyInput'
import Select from '@/components/ui/Select'
import { categoriasPara } from '@/components/movimientos/comun'
import { formatEur } from '@/lib/format'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Movimiento } from '@/types/api'
import f from '@/pages/Movimientos.module.css'
import s from './PartirModal.module.css'

const FORM_ID = 'form-partir'
const MAX_PARTES = 20
const centimos = (n: number) => Math.round(n * 100)

interface Parte {
  clave: number
  categoriaId: string
  importe: string
  descripcion: string
}

interface Props {
  movimiento: Movimiento
  onClose: () => void
  /** Ya está partido: el movimiento que se veía ha cambiado. */
  onPartido: () => void
}

/**
 * Reparte un gasto o un ingreso entre varias categorías. La primera parte se queda
 * con lo que no se asigna a las demás, así siempre suma lo mismo.
 */
export default function PartirModal({ movimiento: m, onClose, onPartido }: Props) {
  const { data: categorias } = useCategorias()
  const { data: cuentas } = useCuentas()
  const partir = usePartirMovimiento()
  const vacia = (clave: number): Parte => ({ clave, categoriaId: '', importe: '', descripcion: m.descripcion ?? '' })
  const [primera, setPrimera] = useState({
    categoriaId: String(m.categoriaId ?? ''),
    descripcion: m.descripcion ?? '',
  })
  const [otras, setOtras] = useState<Parte[]>([vacia(1)])
  const [err, setErr] = useState<string | null>(null)

  const total = centimos(Math.abs(Number(m.importe)))
  const repartido = otras.reduce((a, p) => a + centimos(Number(p.importe) || 0), 0)
  const queda = total - repartido
  const opciones = categoriasPara(m, categorias ?? [], cuentas ?? []).map((c) => ({
    value: String(c.id),
    label: c.nombre,
    color: c.color,
  }))

  function cambiar(clave: number, cambios: Partial<Parte>) {
    setErr(null)
    setOtras((ps) => ps.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (partir.isPending) return
    if (!primera.categoriaId || otras.some((p) => !p.categoriaId)) return setErr('Elige la categoría de cada parte.')
    if (otras.some((p) => !(centimos(Number(p.importe)) > 0)))
      return setErr('Pon el importe de cada parte, mayor que 0.')
    if (queda <= 0) return setErr(`Las partes no pueden llegar a ${formatEur(total / 100)}: la primera se quedaría sin nada.`)
    try {
      await partir.mutateAsync({
        id: m.id,
        partes: [
          { categoriaId: Number(primera.categoriaId), importe: queda / 100, descripcion: primera.descripcion.trim() },
          ...otras.map((p) => ({
            categoriaId: Number(p.categoriaId),
            importe: centimos(Number(p.importe)) / 100,
            descripcion: p.descripcion.trim(),
          })),
        ],
      })
      notifyOk(`Partido en ${otras.length + 1} movimientos`)
      onPartido()
    } catch (error) {
      notifyError(error)
    }
  }

  const texto = (valor: string, etiqueta: string, onChange: (v: string) => void) => (
    <div className={f.field}>
      <input
        type="text"
        maxLength={255}
        placeholder="Descripción (opcional)"
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={680}
      title={`Partir ${formatEur(total / 100)}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={partir.isPending}>
            Cancelar
          </button>
          <button type="submit" form={FORM_ID} className={f.btn} disabled={partir.isPending}>
            {partir.isPending ? 'Guardando…' : 'Partir'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate>
        <div className={s.parte}>
          <Select
            value={primera.categoriaId}
            options={opciones}
            buscable
            ariaLabel="Categoría de la parte 1"
            onChange={(v) => setPrimera((p) => ({ ...p, categoriaId: v }))}
          />
          <output className={s.queda} data-mal={queda <= 0 || undefined} aria-label="Lo que queda en la parte 1">
            {formatEur(queda / 100)}
          </output>
          {texto(primera.descripcion, 'Descripción de la parte 1', (descripcion) =>
            setPrimera((p) => ({ ...p, descripcion })),
          )}
          <span />
        </div>
        {otras.map((p, i) => (
          <div key={p.clave} className={s.parte}>
            <Select
              value={p.categoriaId}
              options={opciones}
              buscable
              placeholder="Categoría"
              ariaLabel={`Categoría de la parte ${i + 2}`}
              onChange={(categoriaId) => cambiar(p.clave, { categoriaId })}
            />
            <div className={f.field}>
              <MoneyInput
                step="0.01"
                min="0"
                placeholder="0,00"
                aria-label={`Importe de la parte ${i + 2}`}
                data-autofocus={i === 0 ? true : undefined}
                value={p.importe}
                onChange={(e) => cambiar(p.clave, { importe: e.target.value })}
              />
            </div>
            {texto(p.descripcion, `Descripción de la parte ${i + 2}`, (descripcion) => cambiar(p.clave, { descripcion }))}
            {otras.length > 1 ? (
              <IconButton
                icon="delete"
                danger
                label={`Quitar la parte ${i + 2}`}
                onClick={() => setOtras((ps) => ps.filter((x) => x.clave !== p.clave))}
              />
            ) : (
              <span />
            )}
          </div>
        ))}
        {otras.length + 1 < MAX_PARTES && (
          <button
            type="button"
            className={f.btnGhost}
            onClick={() => setOtras((ps) => [...ps, vacia(Math.max(...ps.map((p) => p.clave)) + 1)])}
          >
            + Otra parte
          </button>
        )}
        {err && <p className={f.error} role="alert">{err}</p>}
        <p className={f.hint}>
          Quedan como movimientos sueltos, con la misma fecha y cuenta. El saldo no cambia. Para volver
          atrás hay que borrar las partes y corregir el importe.
        </p>
      </form>
    </Modal>
  )
}
