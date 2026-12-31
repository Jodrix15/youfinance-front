import type { ReactNode } from 'react'
import s from './Huchas.module.css'

export const IMAGENES = ['viaje', 'emergencia', 'coche', 'regalo', 'casa', 'boda', 'estudios', 'otra'] as const
export type Imagen = (typeof IMAGENES)[number]

/** Un dibujo por tipo de hucha. Su color de fondo es también el de la hucha en las barras. */
export const DIBUJOS: Record<Imagen, { nombre: string; fondo: string; trazos: ReactNode }> = {
  viaje: {
    nombre: 'Viaje',
    fondo: '#12707c',
    trazos: (
      <>
        <circle cx="70" cy="28" r="13" fill="#ffd166"/>
        <path d="M-900 74h900q12-6 25 0t25 0 25 0 25 0h900v140H-900z" fill="#0b4a55"/>
        <path d="M26 78q14-14 40 0z" fill="#f4d9a4"/>
        <path d="M45 74q-1-20 4-34" fill="none" stroke="#7a4b2a" strokeWidth="4" strokeLinecap="round"/>
        <path d="M49 40q-14-10-25 2 13-5 25-2-10 4-13 17 8-12 13-17 9 5 11 17 3-13-11-17 13-4 23 4-7-14-23-4" fill="#5fd3a0"/>
      </>
    ),
  },
  emergencia: {
    nombre: 'Emergencia',
    fondo: '#a63a2e',
    trazos: (
      <>
        <path d="M50 20a34 34 0 0 1 34 34q-8.500-7-17 0-8.500-7-17 0-8.500-7-17 0-8.500-7-17 0a34 34 0 0 1 34-34" fill="#ffd9a0"/>
        <path d="M50 14v64q0 9 8.500 9t8.500-9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
        <path d="M14 72v9M28 78v9M84 72v9" stroke="#ffb3a3" strokeWidth="4" strokeLinecap="round"/>
      </>
    ),
  },
  coche: {
    nombre: 'Coche',
    fondo: '#8a5a10',
    trazos: (
      <>
        <path d="M-900 78h1900v140H-900z" fill="#5d3b06"/>
        <path d="M8 89h14M36 89h14M64 89h14M92 89h8" stroke="#ffe2a8" strokeWidth="3"/>
        <path d="M12 72V58q0-5 6-6l12-3 10-13q2-3 6-3h16q4 0 7 3l11 13q9 1 9 9v14z" fill="#ffd166"/>
        <path d="M37 49l8-10h8v10zM57 49V39h7l8 10z" fill="#5d3b06"/>
        <circle cx="30" cy="73" r="8.500" fill="#23170a"/>
        <circle cx="72" cy="73" r="8.500" fill="#23170a"/>
        <circle cx="30" cy="73" r="3" fill="#ffe2a8"/>
        <circle cx="72" cy="73" r="3" fill="#ffe2a8"/>
      </>
    ),
  },
  regalo: {
    nombre: 'Regalos',
    fondo: '#a12f6b',
    trazos: (
      <>
        <path d="M20 48h60v36H20z" fill="#ffd0e6"/>
        <path d="M15 36h70v14H15z" fill="#fff"/>
        <path d="M44 36h12v48H44z" fill="#ffd166"/>
        <path d="M50 36q-22 0-20-12 3-10 20 12 17-22 20-12 2 12-20 12" fill="none" stroke="#ffd166" strokeWidth="5" strokeLinejoin="round"/>
      </>
    ),
  },
  casa: {
    nombre: 'Vivienda',
    fondo: '#2c5aa8',
    trazos: (
      <>
        <path d="M-900 82h1900v140H-900z" fill="#1c3d78"/>
        <path d="M24 46h52v38H24z" fill="#fff3dc"/>
        <path d="M14 50l36-30 36 30z" fill="#ff8c69"/>
        <path d="M44 62h13v22H44z" fill="#2c5aa8"/>
        <path d="M29 56h10v10H29zM62 56h10v10H62z" fill="#8fc1ff"/>
      </>
    ),
  },
  boda: {
    nombre: 'Boda',
    fondo: '#6d4aa8',
    trazos: (
      <>
        <circle cx="38" cy="58" r="20" fill="none" stroke="#ffd166" strokeWidth="6"/>
        <circle cx="62" cy="58" r="20" fill="none" stroke="#ffe9b8" strokeWidth="6"/>
        <path d="M62 38l-9-10 5-7h8l5 7z" fill="#bfe8ff"/>
      </>
    ),
  },
  estudios: {
    nombre: 'Estudios',
    fondo: '#1f7a55',
    trazos: (
      <>
        <path d="M50 24l42 17-42 17L8 41z" fill="#10241c"/>
        <path d="M26 50v18q24 14 48 0V50L50 60z" fill="#1c4434"/>
        <path d="M84 44v24" stroke="#ffd166" strokeWidth="3.500"/>
        <circle cx="84" cy="71" r="4.500" fill="#ffd166"/>
      </>
    ),
  },
  otra: {
    nombre: 'Otra',
    fondo: '#4b5563',
    trazos: (
      <>
        <path d="M32 26h36v8H32z" fill="#cbd5e1"/>
        <path d="M34 34h32q10 8 10 20v22q0 10-10 10H34q-10 0-10-10V54q0-12 10-20" fill="#9fb3c8"/>
        <path d="M24 60h52v16q0 10-10 10H34q-10 0-10-10z" fill="#ffd166"/>
        <circle cx="50" cy="48" r="8" fill="#ffd166"/>
      </>
    ),
  },
}

/** Lo que se guarda es un texto libre: si algún día no existe, sale el dibujo genérico. */
export const dibujoDe = (imagen: string) => DIBUJOS[imagen as Imagen] ?? DIBUJOS.otra

export default function Dibujo({ imagen, grande }: { imagen: string; grande?: boolean }) {
  const d = dibujoDe(imagen)
  return (
    <span className={`${s.dibujo} ${grande ? s.dibujoGrande : ''}`} style={{ background: grande ? undefined : d.fondo }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">{d.trazos}</svg>
    </span>
  )
}

/** Fila de dibujos para elegir uno. */
export function ElegirDibujo({ valor, onChange }: { valor: string; onChange: (v: Imagen) => void }) {
  return (
    <div className={s.elegirDibujo} role="group" aria-label="Imagen">
      {IMAGENES.map((k) => (
        <button key={k} type="button" aria-pressed={valor === k} aria-label={DIBUJOS[k].nombre} title={DIBUJOS[k].nombre} onClick={() => onChange(k)}>
          <Dibujo imagen={k} />
        </button>
      ))}
    </div>
  )
}
