import { useState, type FormEvent } from 'react'
import Select from '@/components/ui/Select'
import { useClasificarInversion } from '@/hooks/useFinance'
import { notifyError, notifyOk } from '@/lib/notify'
import type { Divisa, InversionResponse } from '@/types/api'
import { Campo, numerico, type Fallo } from './campos'
import { DIVISAS, NO_TIENE, SECTORES, ZONAS } from './clasificacion'
import { num } from './common'
import s from './Cartera.module.css'
import f from '@/pages/Inversiones.module.css'

type Partes = Record<string, string>

const alFormulario = (partes: Partial<Record<string, number>>): Partes =>
  Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, String(Number(v))]))
/** Las fichas de los fondos redondean y pueden pasarse un poco. El back pone el mismo tope. */
const SUMA_MAXIMA = 105

/** null si algo no es un número de 0 a 100 o si suman demasiado. */
function leer(partes: Partes) {
  const l = Object.entries(partes).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, num(v)] as const)
  if (l.some(([, v]) => !(v >= 0 && v <= 100)) || l.reduce((a, [, v]) => a + v, 0) > SUMA_MAXIMA + 0.001) return null
  return Object.fromEntries(l.filter(([, v]) => v > 0))
}

/** Divisa, zonas y sectores de una posición. Se escriben a mano, de la ficha del fondo. */
export default function FormularioClasificacion({ formId, posicion: p, onGuardada, onGuardando }: {
  formId: string
  posicion: InversionResponse
  onGuardada: (p: InversionResponse) => void
  onGuardando: (v: boolean) => void
}) {
  const clasificar = useClasificarInversion()
  const [divisa, setDivisa] = useState<Divisa | ''>(p.divisa ?? '')
  const [zonas, setZonas] = useState(() => alFormulario(p.zonas))
  const [sectores, setSectores] = useState(() => alFormulario(p.sectores))
  const [fallo, setFallo] = useState<Fallo>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const [z, sec] = [leer(zonas), leer(sectores)]
    const mal = !z ? 'zonas' : !sec ? 'sectores' : null
    if (mal) return setFallo({ campo: mal, texto: 'Pon porcentajes de 0 a 100 que sumen 100.' })
    onGuardando(true)
    try {
      const nueva = await clasificar.mutateAsync({ id: p.id, divisa: divisa || null, zonas: z!, sectores: sec! })
      notifyOk('Datos guardados')
      onGuardada(nueva)
    } catch (error) {
      notifyError(error)
    } finally {
      onGuardando(false)
    }
  }

  const bloque = (clave: string, titulo: string, opciones: { value: string; label: string }[], valores: Partes, poner: (v: Partes) => void) => (
    <fieldset className={s.partes}>
      <legend>{titulo}</legend>
      <p className={s.nota}>En porcentaje. Si es una sola empresa, pon 100 en la suya.</p>
      {opciones.map((o) => (
        <div key={o.value} className={s.par}>
          <label htmlFor={`${clave}-${o.value}`}>{o.value.startsWith('NINGUN') ? NO_TIENE : o.label}</label>
          <span className={f.field}>
            <input
              id={`${clave}-${o.value}`}
              {...numerico}
              max={100}
              value={valores[o.value] ?? ''}
              onChange={(e) => {
                poner({ ...valores, [o.value]: e.target.value })
                setFallo(null)
              }}
            />
          </span>
        </div>
      ))}
      {fallo?.campo === clave && <div className={f.fieldError} role="alert">{fallo.texto}</div>}
    </fieldset>
  )

  return (
    <form id={formId} onSubmit={guardar} noValidate>
      <Campo id="pos-divisa" etiqueta="Divisa" ayuda="La de lo que hay dentro. No cambia ningún importe.">
        <Select<Divisa | ''>
          id="pos-divisa"
          ariaLabel="Divisa"
          value={divisa}
          onChange={setDivisa}
          options={[{ value: '', label: 'Sin indicar' }, ...DIVISAS.map(({ value, label }) => ({ value, label }))]}
        />
      </Campo>
      {bloque('zonas', 'Zona', ZONAS, zonas, setZonas)}
      {bloque('sectores', 'Sector', SECTORES, sectores, setSectores)}
    </form>
  )
}
