import { useId } from 'react'
import type { EstadoTrofeo, MetalTrofeo, PistaCodigo } from '@/types/api'
import s from './Trofeos.module.css'

const METAL: Record<MetalTrofeo, [claro: string, oscuro: string, tinta: string, puntos: number]> = {
  BRONCE: ['#e0a06c', '#9a5c2f', '#3d2110', 1],
  PLATA: ['#dfe5ec', '#8792a0', '#28303a', 2],
  ORO: ['#f6d568', '#b98412', '#4a3303', 3],
  PLATINO: ['#b5ecf7', '#4787b5', '#0d3450', 4],
}

/** Dibujo de cada pista, en una caja de 24. */
const DIBUJO: Record<PistaCodigo, string> = {
  PASOS: 'M6 20V5M6 5h11l-2.5 3.5L17 12H6',
  MOVIMIENTOS: 'M5 9h13M15 6l3 3-3 3M19 16H6M9 13l-3 3 3 3',
  APUNTADOS: 'M5 7h14v12H5zM5 11h14M9 5v3M15 5v3M9 15l2 2 4-4',
  AHORRO_MES: 'M12 5v10M8 11l4 4 4-4M5 19h14',
  TASA_AHORRO: 'M5 17l5-5 3 3 6-7M14 8h5v5',
  MESES_AHORRANDO: 'M5 12.5l4.5 4.5L19 7',
  COLCHON: 'M5 19h14M7 19v-6M12 19V9M17 19V5',
  INVERSIONES: 'M12 20v-9M12 11c0-4 3-6 7-6 0 4-3 6-7 6M12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5',
  DIVERSIFICACION: 'M12 5a7 7 0 1 0 7 7h-7zM15 4.5A7 7 0 0 1 19.5 9H15z',
  DEUDAS: 'M9.5 14.5l5-5M11 7l1.5-1.5a4 4 0 0 1 6 6L17 13M13 17l-1.5 1.5a4 4 0 0 1-6-6L7 11',
  HUCHAS: 'M12 20a8 8 0 1 1 0-16 8 8 0 0 1 0 16M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7',
}

const hexagono = (r: number) =>
  [0, 1, 2, 3, 4, 5]
    .map((k) => {
      const a = (Math.PI / 3) * k - Math.PI / 2
      return `${(32 + r * Math.cos(a)).toFixed(1)},${(32 + r * Math.sin(a)).toFixed(1)}`
    })
    .join(' ')

/** Medalla de un trofeo. Los puntos de abajo dicen el metal sin depender del color. */
export default function Medalla({ pista, metal, estado }: {
  pista: PistaCodigo
  metal: MetalTrofeo
  estado: EstadoTrofeo
}) {
  const id = `m${useId().replace(/:/g, '')}`
  const [claro, oscuro, tinta, puntos] = METAL[metal]
  const dibujo = (color: string, grosor: number) => (
    <path
      d={DIBUJO[pista]}
      transform="translate(17.6 15.5) scale(1.2)"
      fill="none"
      stroke={color}
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
  if (estado === 'SIN_CONSEGUIR')
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <polygon points={hexagono(27)} fill="var(--bg2)" stroke="var(--border2)" strokeWidth="2" strokeDasharray="4 4" strokeLinejoin="round" />
        <g opacity=".7">{dibujo('var(--tx2)', 1.5)}</g>
      </svg>
    )
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={claro} />
          <stop offset="1" stopColor={oscuro} />
        </linearGradient>
      </defs>
      <g className={estado === 'EN_PAUSA' ? s.apagada : undefined}>
        <polygon points={hexagono(28)} fill={`url(#${id})`} stroke={oscuro} strokeWidth="4" strokeLinejoin="round" />
        <polygon points={hexagono(22.5)} fill={claro} fillOpacity=".45" stroke={tinta} strokeOpacity=".28" strokeWidth="1.5" strokeLinejoin="round" />
        {dibujo(tinta, 1.9)}
        {Array.from({ length: puntos }, (_, k) => (
          <circle key={k} cx={32 + (k - (puntos - 1) / 2) * 5} cy="50" r="1.7" fill={tinta} />
        ))}
      </g>
      {estado === 'EN_PAUSA' && (
        <g>
          <circle cx="51" cy="51" r="10" fill="var(--bg3)" stroke="var(--border2)" />
          <path d="M48.5 47v8M53.5 47v8" stroke="var(--tx1)" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {estado === 'EN_RIESGO' && (
        <g>
          <circle cx="51" cy="51" r="10" fill="#e3a62f" />
          <path d="M51 46v6M51 55.5v.1" stroke="#2b1c00" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}
