import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import type { ElementoPatrimonio } from '@/types/api'
import { nombreElemento, type Grupo } from './comun'
import s from '@/pages/Cuentas.module.css'

interface Props {
  grupos: Grupo[]
  elementos: ElementoPatrimonio[]
  /** Claves de lo que no se mira. */
  fuera: string[]
  onAplicar: (fuera: string[]) => void
  onClose: () => void
}

/** Se monta al abrirse. */
export default function FiltrarModal({ grupos, elementos, fuera: inicial, onAplicar, onClose }: Props) {
  const [fuera, setFuera] = useState(inicial)
  const marcar = (claves: string[], dentro: boolean) =>
    setFuera((f) => (dentro ? f.filter((c) => !claves.includes(c)) : [...new Set([...f, ...claves])]))
  const casilla = (texto: string, claves: string[], clase: string) => (
    <label key={`${clase}-${claves.join()}`} className={clase}>
      <input
        type="checkbox"
        checked={claves.every((c) => !fuera.includes(c))}
        onChange={(e) => marcar(claves, e.target.checked)}
      />
      {texto}
    </label>
  )
  return (
    <Modal
      open
      onClose={onClose}
      title="Filtrar cuentas"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            className={s.btn}
            disabled={elementos.every((e) => fuera.includes(e.clave))}
            onClick={() => { onAplicar(fuera); onClose() }}
          >
            Aplicar
          </button>
        </>
      }
    >
      <div className={s.filtro}>
        {casilla('Todas', elementos.map((e) => e.clave), s.filtroTodas)}
        {grupos.map((g) => {
          const suyos = elementos.filter((e) => e.grupo === g.clave)
          return suyos.length > 0 && (
            <div key={g.clave}>
              {casilla(g.titulo, suyos.map((e) => e.clave), s.filtroGrupo)}
              {suyos.map((e) => casilla(nombreElemento(e) + (e.cerradaEl ? ' (cerrada)' : ''), [e.clave], s.filtroCuenta))}
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
