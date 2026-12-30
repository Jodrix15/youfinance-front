import { afterEach, describe, expect, it, vi } from 'vitest'
import { movimientosACsv, nombreFichero } from './exportarCsv'
import { hoyISO } from './fecha'
import { formatEur, formatPct, setActiveCurrency } from './format'
import { calcularGastosFijos, mensualDeuda } from './gastosFijos'
import type { DeudaResponse, GastoRecurrenteResponse, Movimiento } from '@/types/api'

afterEach(() => {
  vi.useRealTimers()
  setActiveCurrency('EUR')
})

const deuda = (d: Partial<DeudaResponse>) =>
  ({ cuota: 100, frecuencia: 'MENSUAL', cantidadPendiente: 500, fechaInicio: null, fechaVencimiento: null, ...d }) as DeudaResponse
const gasto = (g: Partial<GastoRecurrenteResponse>) =>
  ({ active: true, tipoPago: 'SUSCRIPCION', frecuencia: 'MENSUAL', importeActual: 10, ...g }) as GastoRecurrenteResponse
const mov = (m: Partial<Movimiento>) =>
  ({ id: 1, tipoMovimiento: 'GASTO', importe: -12.5, fechaTransaccion: '2026-05-03', categoriaNombre: 'Comida', descripcion: null, ...m }) as Movimiento

describe('hoyISO', () => {
  it('usa la fecha local, también justo después de medianoche', () => {
    expect(hoyISO(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(hoyISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})

describe('gastos fijos', () => {
  it('reparte lo anual entre doce y separa por tipo', () => {
    const r = calcularGastosFijos(
      [
        gasto({ importeActual: 10 }),
        gasto({ importeActual: 120, frecuencia: 'ANUAL' }),
        gasto({ importeActual: 50, tipoPago: 'RECURRENTE' }),
        gasto({ importeActual: 999, active: false }),
      ],
      [deuda({ cuota: 1200, frecuencia: 'ANUAL' })],
    )
    expect(r).toEqual({ suscripciones: 20, recurrentesMensuales: 50, cuotasDeuda: 100, total: 170 })
  })

  it('no cuenta deudas saldadas, vencidas ni sin empezar', () => {
    vi.useFakeTimers({ now: new Date(2026, 4, 10, 12) })
    const r = calcularGastosFijos(undefined, [
      deuda({ cantidadPendiente: 0 }),
      deuda({ fechaVencimiento: '2026-05-09' }),
      deuda({ fechaInicio: '2026-05-11' }),
      deuda({ cuota: 30, fechaInicio: '2026-05-10', fechaVencimiento: '2026-05-10' }),
    ])
    expect(r.cuotasDeuda).toBe(30)
  })

  it('una deuda sin cuota no suma', () => {
    expect(mensualDeuda(deuda({ cuota: 0 }))).toBe(0)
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
