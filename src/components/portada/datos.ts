// Cifras de ejemplo de la portada. No salen de ninguna cuenta real, y tienen que
// cuadrar entre sí porque se repiten en varios bloques: cuentas + inversiones − deuda =
// patrimonio; suscripciones + recurrentes + cuota = gasto fijo.

export const COLOR = {
  azul: '#2f81f7',
  verde: '#1d9e75',
  ambar: '#d29922',
  morado: '#8b7ec8',
  coral: '#d85a30',
  rojo: '#f85149',
} as const

export interface Porcion {
  nombre: string
  valor: number
  color: string
}

export const CUENTAS = { nomina: 3420.5, ahorro: 10900, efectivo: 500, total: 14820.5 }
export const INVERSIONES = 23400
export const DEUDA = { pendiente: 6150, inicial: 9840, pagado: 3690, cuota: 205 }
export const PATRIMONIO = CUENTAS.total + INVERSIONES - DEUDA.pendiente
export const FIJOS = { suscripciones: 46.97, recurrentes: 612, cuotas: DEUDA.cuota, total: 863.97 }

export const SERIE_PATRIMONIO = [
  24100, 24650, 25300, 25150, 26400, 27200, 27050, 28300, 29400, 30150, 31200, 32070.5,
]
export const SERIE_INVERSIONES = [
  17200, 17500, 18100, 17900, 18800, 19400, 19100, 20200, 21100, 21800, 22700, 23400,
]
export const SERIE_AHORROS = [
  14900, 14950, 14800, 14650, 14900, 14900, 14850, 14800, 14800, 14650, 14800, 14820.5,
]
export const SERIE_FONDO = [
  24100, 24500, 25600, 25200, 26500, 27900, 27600, 29300, 31000, 32070,
]

export const INGRESOS_MES = [
  2150, 2150, 2150, 2210, 2150, 3050, 2150, 2150, 2190, 2150, 2150, 2150,
]
export const GASTOS_MES = [
  1420, 1290, 1510, 1360, 1680, 1450, 1890, 1620, 1340, 1390, 1540, 1305,
]

export const CATEGORIAS: Porcion[] = [
  { nombre: 'Vivienda', valor: 612, color: COLOR.azul },
  { nombre: 'Supermercado', valor: 286, color: COLOR.verde },
  { nombre: 'Coche', valor: 266, color: COLOR.ambar },
  { nombre: 'Ocio', valor: 94, color: COLOR.morado },
  { nombre: 'Suscripciones', valor: 46.97, color: COLOR.coral },
]

export const DISTRIBUCION: Porcion[] = [
  { nombre: 'Inversiones', valor: INVERSIONES, color: COLOR.verde },
  { nombre: 'Cuentas', valor: CUENTAS.total, color: COLOR.ambar },
]

export const CARTERA: Porcion[] = [
  { nombre: 'Fondos indexados', valor: 14600, color: COLOR.azul },
  { nombre: 'ETF', valor: 6300, color: COLOR.verde },
  { nombre: 'Cripto', valor: 2500, color: COLOR.ambar },
]

export const suma = (valores: number[]) => valores.reduce((a, b) => a + b, 0)

/** «3.420,50 €». Siempre en euros, porque son importes de muestra. */
export function eur(valor: number, conSigno = false): string {
  const [entero, decimales] = Math.abs(valor).toFixed(2).split('.')
  const signo = valor < 0 ? '−' : conSigno ? '+' : ''
  return `${signo}${entero.replace(/\B(?=(\d{3})+$)/g, '.')},${decimales} €`
}

/** Curva suave que pasa por todos los puntos, para un `<path>` de SVG. */
export function curva(
  valores: number[],
  { ancho = 760, alto = 200, min = 10000, max = 35000 } = {},
): string {
  const puntos = valores.map((v, i) => [
    (i * ancho) / (valores.length - 1),
    alto - ((v - min) / (max - min)) * alto,
  ])
  return puntos
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y.toFixed(1)}`
      const [xa, ya] = puntos[i - 1]
      const medio = ((xa + x) / 2).toFixed(1)
      return `C${medio} ${ya.toFixed(1)} ${medio} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}
