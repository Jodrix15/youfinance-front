import { afterEach, describe, expect, it, vi } from 'vitest'
import { movimientosACsv, nombreFichero } from './exportarCsv'
import { hoyISO } from './fecha'
import { formatEur, formatPct, setActiveCurrency } from './format'
import type { Movimiento } from '@/types/api'

afterEach(() => {
  vi.useRealTimers()
  setActiveCurrency('EUR')
})

const mov = (m: Partial<Movimiento>) =>
  ({ id: 1, tipoMovimiento: 'GASTO', importe: -12.5, fechaTransaccion: '2026-05-03', categoriaNombre: 'Comida', descripcion: null, ...m }) as Movimiento

describe('hoyISO', () => {
  it('usa la fecha local, también justo después de medianoche', () => {
    expect(hoyISO(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(hoyISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})

describe('formato', () => {
  const limpio = (t: string) => t.replace(/\s/g, ' ')
  it('muestra los céntimos y respeta la moneda activa', () => {
    expect(limpio(formatEur(12.5))).toBe('12,50 €')
    expect(limpio(formatEur(12.5, false))).toMatch(/^1[23] €$/)
    setActiveCurrency('USD')
    expect(formatEur(1)).toContain('$')
  })
  it('sin valor pinta un guion', () => {
    expect(formatEur(null)).toBe('—')
    expect(formatPct(undefined)).toBe('—')
    expect(limpio(formatPct(4.5))).toBe('4,5 %')
  })
})

describe('exportar a CSV', () => {
  const filas = (ms: Movimiento[]) => movimientosACsv(ms).trimEnd().split('\r\n')

  it('escribe cabecera, signo y coma decimal', () => {
    expect(filas([mov({})])).toEqual([
      '\uFEFFFecha;Tipo;Categoría;Descripción;Importe;Otra cuenta',
      '2026-05-03;GASTO;Comida;;-12,50;',
    ])
  })
  it('protege separadores y comillas', () => {
    expect(filas([mov({ descripcion: 'pan; "leche"' })])[1]).toContain('"pan; ""leche"""')
  })
  it('no deja que un texto se ejecute como fórmula', () => {
    expect(filas([mov({ descripcion: '=1+1' })])[1]).toContain(";'=1+1;")
  })
  it('limpia el nombre del fichero', () => {
    expect(nombreFichero('Nómina / Ahorro')).toBe('nomina-ahorro')
    expect(nombreFichero('€')).toBe('cuenta')
  })
})
