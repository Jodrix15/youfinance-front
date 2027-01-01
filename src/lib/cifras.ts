/**
 * Qué es una cifra, para saber de qué color va. Es la única regla de color de los
 * importes de la app: la tabla está en CLAUDE.md, «Colores de las cifras».
 */
export type TipoCifra =
  /** Lo que se gana o se pierde, y el patrimonio: verde si es positivo, rojo si es negativo. */
  | 'signo'
  /** Dinero que entra: verde. */
  | 'ingreso'
  /** Dinero que se va: rojo. */
  | 'gasto'
  /** Lo que queda por pagar: rojo. */
  | 'deuda'
  /** Lo ya pagado de una deuda: verde. */
  | 'pagado'
  /** Cuánto ha subido un gasto o una deuda: rojo si sube, verde si baja. */
  | 'subida'
  /** Lo que hay en una cuenta: solo se avisa, en rojo, si es negativo. */
  | 'saldo'
  /** Lo que se espera gastar: amarillo. */
  | 'prevision'

const SUBE = 'var(--sube)'
const BAJA = 'var(--baja)'

/** Color de una cifra. Sin él (`undefined`), el del texto: así sale siempre el 0, menos en una previsión. */
export function colorCifra(tipo: TipoCifra, valor: number | null | undefined): string | undefined {
  const n = Number(valor)
  if (valor == null || Number.isNaN(n)) return undefined
  if (tipo === 'prevision') return 'var(--prevision)'
  if (n === 0) return undefined
  switch (tipo) {
    case 'signo': return n > 0 ? SUBE : BAJA
    case 'subida': return n > 0 ? BAJA : SUBE
    case 'saldo': return n < 0 ? BAJA : undefined
    case 'ingreso':
    case 'pagado': return SUBE
    case 'gasto':
    case 'deuda': return BAJA
  }
}
