import type { ValoresPasados } from '@/types/api'

const ANCHO = 92
const ALTO = 28
const MAX_PUNTOS = 40

/** Línea de una fila. Donde no hay dato no se dibuja. */
export default function Minigrafico({ valores, color }: { valores?: ValoresPasados; color: string }) {
  if (!valores) return null
  const salto = Math.max(1, Math.floor(valores.length / MAX_PUNTOS))
  const puntos = valores
    .map((v, i) => ({ i, v }))
    .filter((p): p is { i: number; v: number } =>
      p.v != null && (p.i % salto === 0 || p.i === valores.length - 1))
  if (puntos.length < 2) return null
  const lista = puntos.map((p) => Number(p.v))
  const min = Math.min(...lista)
  const max = Math.max(...lista)
  const x = (i: number) => 2 + (i / (valores.length - 1)) * (ANCHO - 4)
  const y = (v: number) => (max === min ? ALTO / 2 : ALTO - 3 - ((v - min) / (max - min)) * (ALTO - 6))
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} width={ANCHO} height={ALTO} aria-hidden="true">
      <polyline
        points={puntos.map((p) => `${x(p.i).toFixed(1)},${y(Number(p.v)).toFixed(1)}`).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}
