import { useState } from 'react'
import Flotante from '@/components/ui/Flotante'
import { iguales, periodosHechos, tituloPeriodo, vecino, type Periodo } from '@/lib/periodo'
import s from './Filtros.module.css'

interface Props {
  periodo: Periodo
  onCambiar: (p: Periodo) => void
}

/** Las fechas que se ven. Con un mes o un año entero, las flechas pasan al de al lado. */
export default function FiltroFechas({ periodo, onCambiar }: Props) {
  const antes = vecino(periodo, -1)
  const despues = vecino(periodo, 1)
  return (
    <div className={s.fechas} role="group" aria-label="Fechas">
      {antes && (
        <button type="button" className={s.flecha} aria-label={`Ir a ${tituloPeriodo(antes)}`} onClick={() => onCambiar(antes)}>
          ‹
        </button>
      )}
      <Flotante boton={tituloPeriodo(periodo)} className={s.boton} etiqueta={`Fechas: ${tituloPeriodo(periodo)}`} titulo="Elegir fechas">
        {(cerrar) => (
          <Elegir
            periodo={periodo}
            onElegir={(p) => {
              onCambiar(p)
              cerrar()
            }}
          />
        )}
      </Flotante>
      {despues && (
        <button type="button" className={s.flecha} aria-label={`Ir a ${tituloPeriodo(despues)}`} onClick={() => onCambiar(despues)}>
          ›
        </button>
      )}
    </div>
  )
}

function Elegir({ periodo, onElegir }: { periodo: Periodo; onElegir: (p: Periodo) => void }) {
  const [propio, setPropio] = useState(periodo)
  // Al teclear el año a medias el navegador da fechas como 0002-01-01.
  const valida = (f: string) => f === '' || f >= '1900'
  const { desde, hasta } = propio

  return (
    <div className={s.elegirFechas}>
      {periodosHechos().map((h) => (
        <button
          key={h.nombre}
          type="button"
          className={s.opcion}
          aria-pressed={iguales(h.periodo, periodo)}
          onClick={() => onElegir(h.periodo)}
        >
          {h.nombre}
        </button>
      ))}
      <form
        className={s.propio}
        onSubmit={(e) => {
          e.preventDefault()
          // Al revés se entiende igual.
          onElegir(desde && hasta && desde > hasta ? { desde: hasta, hasta: desde } : propio)
        }}
      >
        <label>
          Desde
          <input type="date" value={desde} onChange={(e) => setPropio({ ...propio, desde: e.target.value })} />
        </label>
        <label>
          Hasta
          <input type="date" value={hasta} onChange={(e) => setPropio({ ...propio, hasta: e.target.value })} />
        </label>
        <button type="submit" className={s.aplicar} disabled={!valida(desde) || !valida(hasta) || iguales(propio, periodo)}>
          Ver estas fechas
        </button>
      </form>
    </div>
  )
}
