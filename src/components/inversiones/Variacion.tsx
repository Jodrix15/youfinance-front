import { colorCifra } from '@/lib/cifras'
import { fechaCorta } from '@/components/patrimonio/comun'
import s from './Cartera.module.css'

const pct = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Cuánto ha cambiado el precio. Sin dato es «no se sabe», no un 0 %. */
export default function Variacion({ valor, desde, nota }: { valor?: number | null; desde?: string; nota?: string }) {
  if (valor == null) return <span className={s.nada} title="Hacen falta al menos dos precios de días distintos">—</span>
  return (
    <span className={s.variacion}>
      <span className={s.pastilla} data-signo={Math.sign(valor)} style={{ color: colorCifra('signo', valor) }}>
        {valor > 0 ? '↑ ' : valor < 0 ? '↓ ' : ''}{pct.format(Math.abs(valor))} %
      </span>
      {desde && <small>desde el {fechaCorta(desde)}</small>}
      {nota && <small>{nota}</small>}
    </span>
  )
}
