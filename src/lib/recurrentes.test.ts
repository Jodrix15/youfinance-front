import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GastoRecurrenteResponse } from '@/types/api'
import { cobroEnMes, cobrosDelMes, evolucion, precioInicial, sumaCobros, ultimosCobros } from './recurrentes'

type Datos = Partial<Omit<GastoRecurrenteResponse, 'historial' | 'periodos'>> & {
  precios?: [string, number][]
  tramos?: [string, string | null][]
}
function pago({ precios = [], tramos = [['2026-01-10', null]], ...resto }: Datos): GastoRecurrenteResponse {
  return {
    id: 1, nombre: 'Pago', tipoPago: 'RECURRENTE', frecuencia: 'MENSUAL', tipoImporte: 'FIJO', active: true,
    importeActual: 10, fechaPrimerPago: tramos[0][0],
    historial: precios.map(([fechaVariacionImporte, importe], id) => ({ id, fechaVariacionImporte, importe })),
    periodos: tramos.map(([fechaInicio, fechaFin], id) => ({ id, fechaInicio, fechaFin, fechaUltimoPago: null })),
    ...resto,
  } as GastoRecurrenteResponse
}
const importes = (r: GastoRecurrenteResponse, anio = 2026) =>
  Array.from({ length: 12 }, (_, m) => cobroEnMes(r, anio, m)?.importe)

describe('cobroEnMes', () => {
  it('un mensual empieza el mes del alta, no antes', () => {
    const r = pago({ precios: [['2026-03-10', 10]], tramos: [['2026-03-10', null]] })
    expect(importes(r).slice(0, 4)).toEqual([undefined, undefined, 10, 10])
  })

  it('un anual solo se paga en su mes, y todos los años', () => {
    const r = pago({ frecuencia: 'ANUAL', precios: [['2025-11-14', 380]], tramos: [['2025-11-14', null]] })
    expect(importes(r).filter((x) => x !== undefined)).toEqual([380])
    expect(cobroEnMes(r, 2026, 10)).toMatchObject({ dia: 14, fecha: '2026-11-14', importe: 380 })
    expect(cobroEnMes(r, 2024, 10)).toBeNull()
  })

  it('usa el precio que había el día del cobro', () => {
    const r = pago({ precios: [['2026-01-10', 10], ['2026-03-10', 12], ['2026-04-11', 15]] })
    expect(importes(r).slice(0, 5)).toEqual([10, 10, 12, 12, 15])
  })

  it('si todos los precios son posteriores al cobro, usa el primero', () => {
    expect(cobroEnMes(pago({ precios: [['2026-06-01', 20]] }), 2026, 1)?.importe).toBe(20)
  })

  it('recorta el día en los meses cortos', () => {
    const r = pago({ precios: [['2026-01-31', 10]], tramos: [['2026-01-31', null]] })
    expect(cobroEnMes(r, 2026, 1)?.dia).toBe(28)
    expect(cobroEnMes(r, 2028, 1)?.dia).toBe(29)
    expect(cobroEnMes(r, 2026, 2)?.dia).toBe(31)
  })

  it('una baja deja de contar después, pero no borra lo ya pagado', () => {
    const r = pago({ active: false, precios: [['2026-01-10', 10]], tramos: [['2026-01-10', '2026-03-09'], ['2026-06-20', null]] })
    expect(importes(r).slice(0, 7)).toEqual([10, 10, undefined, undefined, undefined, 10, 10])
    expect(cobroEnMes(r, 2026, 6)?.dia).toBe(20)
  })

  it('un variable sin importe apuntado queda pendiente, sin copiar el anterior', () => {
    const r = pago({ tipoImporte: 'VARIABLE', precios: [['2026-01-10', 60], ['2026-02-10', 55]] })
    expect(importes(r).slice(0, 3)).toEqual([60, 55, null])
  })
})

it('cobrosDelMes ordena por día, filtra por tipo y no suma los pendientes', () => {
  const recs = [
    pago({ id: 1, nombre: 'Alquiler', precios: [['2026-01-10', 700]] }),
    pago({ id: 2, nombre: 'Luz', tipoImporte: 'VARIABLE', tramos: [['2026-01-05', null]] }),
    pago({ id: 3, nombre: 'Música', tipoPago: 'SUSCRIPCION', precios: [['2026-01-02', 11]], tramos: [['2026-01-02', null]] }),
  ]
  const cobros = cobrosDelMes(recs, 2026, 4)
  expect(cobros.map((c) => c.rec.nombre)).toEqual(['Música', 'Luz', 'Alquiler'])
  expect(sumaCobros(cobros)).toBe(711)
  expect(cobrosDelMes(recs, 2026, 4, 'SUSCRIPCION')).toHaveLength(1)
})

it('precioInicial es el primero del historial, aunque llegue desordenado', () => {
  expect(precioInicial(pago({ precios: [['2026-05-01', 12], ['2026-01-10', 10]] }))).toBe(10)
})

describe('pagos enlazados', () => {
  afterEach(() => void vi.useRealTimers())
  const enlace = (mes: string, importe: number) =>
    ({ mes, transaccionId: 1, fecha: `${mes}-28`, importe, cuentaId: 1, cuentaNombre: 'A', descripcion: null, movimientos: 1 })

  it('distingue pagado, pendiente y sin enlazar', () => {
    vi.useFakeTimers({ now: new Date(2026, 2, 10, 12) })
    const r = pago({ precios: [['2026-01-10', 10]], pagos: [enlace('2026-01', 12)] })
    expect(cobroEnMes(r, 2026, 0)).toMatchObject({ estado: 'PAGADO', importe: 12, dia: 10 })
    expect(cobroEnMes(r, 2026, 1)).toMatchObject({ estado: 'SIN_ENLAZAR', importe: 10 })
    // El mismo día del cobro todavía está pendiente.
    expect(cobroEnMes(r, 2026, 2)?.estado).toBe('PENDIENTE')
    expect(ultimosCobros(r, 12).map((c) => c.fecha.slice(0, 7))).toEqual(['2026-03', '2026-02', '2026-01'])
    expect(ultimosCobros(r, 2)).toHaveLength(2)
  })

  it('un mes pagado sigue contando aunque luego se cambie el alta', () => {
    const r = pago({ precios: [['2026-05-10', 10]], tramos: [['2026-05-10', null]], pagos: [enlace('2026-02', 9)] })
    expect(cobroEnMes(r, 2026, 1)).toMatchObject({ estado: 'PAGADO', importe: 9 })
    expect(cobroEnMes(r, 2026, 2)).toBeNull()
  })

  it('en un variable lo pagado manda sobre lo apuntado', () => {
    const r = pago({ tipoImporte: 'VARIABLE', precios: [['2026-01-10', 50], ['2026-02-10', 55]], pagos: [enlace('2026-02', 58), enlace('2026-03', 61)] })
    expect(importes(r).slice(0, 4)).toEqual([50, 58, 61, null])
    expect(evolucion(r).map((e) => e.importe)).toEqual([50, 58, 61])
    expect(precioInicial(r)).toBe(50)
  })
})
