import { describe, expect, it } from 'vitest'
import type { Movimiento } from '@/types/api'
import {
  diaDeCorte, flujoPorDia, gastoAcumulado, gastoPorCategoria, mediaMensual, primerMes, ritmoDeGasto, sumarMeses, totalesPorMes,
} from './gastos'

const mov = (fechaTransaccion: string, importe: number, resto = {}) =>
  ({ fechaTransaccion, importe, tipoMovimiento: 'GASTO', categoriaNombre: 'Comida', ...resto }) as Movimiento

const feb = { anio: 2026, mes: 2 }

describe('gasto acumulado', () => {
  it('suma por días solo los gastos de ese mes, sin restos de coma flotante', () => {
    const dias = gastoAcumulado(
      [
        mov('2026-02-01', -0.1), mov('2026-02-01', -0.2), mov('2026-02-28', -10),
        mov('2026-01-31', -99), mov('2026-02-05', 500, { tipoMovimiento: 'INGRESO' }),
        mov('2026-02-05', -300, { tipoMovimiento: 'TRANSFERENCIA' }),
      ],
      feb,
    )
    expect(dias).toHaveLength(28)
    expect(dias[0]).toBe(0.3)
    expect(dias[26]).toBe(0.3)
    expect(dias[27]).toBe(10.3)
  })
})

describe('comparación con el mes anterior', () => {
  it('un mes a medias se corta en el día de hoy y uno terminado va entero', () => {
    expect(diaDeCorte(feb, new Date(2026, 1, 10))).toBe(10)
    expect(diaDeCorte(feb, new Date(2026, 1, 28))).toBeNull()
    expect(diaDeCorte(feb, new Date(2026, 2, 10))).toBeNull()
  })
  it('no cuenta lo que viene después del corte', () => {
    const movs = [mov('2026-02-03', -20), mov('2026-02-20', -50), mov('2026-02-04', -5, { categoriaNombre: null })]
    expect([...gastoPorCategoria(movs, feb, 10)]).toEqual([['Comida', 20], ['Otros', 5]])
    expect(gastoPorCategoria(movs, feb, null).get('Comida')).toBe(70)
  })
  it('enero va detrás de diciembre', () => {
    expect(sumarMeses({ anio: 2026, mes: 1 }, -1)).toEqual({ anio: 2025, mes: 12 })
  })
})

describe('media mensual', () => {
  const hoy = new Date(2026, 3, 15)
  const movs = [mov('2026-02-10', -30), mov('2026-04-02', -500)]
  const meses = totalesPorMes(movs, { anio: 2026, mes: 4 }, 6)

  it('cuenta los meses a cero, pero no el que está a medias ni los de antes de empezar', () => {
    expect(meses.map((m) => m.total)).toEqual([0, 0, 0, 30, 0, 500])
    expect(mediaMensual(meses, primerMes(movs), hoy)).toBe(15)
  })
  it('sin meses terminados no hay media', () => {
    expect(mediaMensual(meses, '2026-04', hoy)).toBeNull()
    expect(mediaMensual(meses, null, hoy)).toBeNull()
  })
})

describe('ritmo de gasto', () => {
  const hoy = new Date(2027, 2, 31) // miércoles, 31 de marzo

  it('compara con los mismos días del mes pasado, aunque sea más corto', () => {
    const r = ritmoDeGasto([mov('2027-02-01', -10), mov('2027-02-28', -40), mov('2027-03-02', -30)], 'mes', hoy)
    expect(r).toMatchObject({ llevas: 30, llevabas: 50, otroMes: { anio: 2027, mes: 2 }, hastaDia: 28 })
  })
  it('no cuenta lo que entonces venía después, y deja sin valor los días que faltan', () => {
    const r = ritmoDeGasto([mov('2026-12-01', -5), mov('2026-12-20', -90), mov('2027-01-01', -7)], 'mes', new Date(2027, 0, 1))
    expect(r).toMatchObject({ llevas: 7, llevabas: 5 })
    expect(r.actual.slice(0, 2)).toEqual([7, null])
    expect(r.anterior.at(-1)).toBe(95)
  })
  it('la semana empieza en lunes y puede cruzar el año', () => {
    // El 1 de enero de 2027 es viernes.
    const movs = [mov('2026-12-21', -8), mov('2026-12-26', -50), mov('2026-12-28', -3), mov('2027-01-01', -4)]
    const r = ritmoDeGasto(movs, 'semana', new Date(2027, 0, 1))
    expect(r).toMatchObject({ llevas: 7, llevabas: 8 })
    expect(r.actual).toEqual([3, 3, 3, 3, 7, null, null])
  })
  it('este año se compara con el pasado hasta el mismo día', () => {
    const movs = [mov('2026-01-15', -100), mov('2026-03-31', -20), mov('2026-04-01', -500), mov('2027-02-01', -60)]
    expect(ritmoDeGasto(movs, 'anio', hoy)).toMatchObject({ llevas: 60, llevabas: 120 })
  })
  it('el mes medio solo cuenta los meses desde el primer apunte', () => {
    const movs = [mov('2027-01-10', -100), mov('2027-02-10', -50), mov('2027-03-10', -10)]
    expect(ritmoDeGasto(movs, 'media', hoy)).toMatchObject({ llevas: 10, llevabas: 75 })
  })
  it('si entonces no se apuntaba nada, no hay con qué comparar', () => {
    const movs = [mov('2027-03-10', -10)]
    for (const con of ['semana', 'mes', 'mesAnioPasado', 'media', 'anio'] as const) {
      expect(ritmoDeGasto(movs, con, con === 'semana' ? new Date(2027, 2, 10) : hoy).llevabas).toBeNull()
    }
  })
})

it('el flujo por días suma lo suyo de cada uno y deja fuera lo que no es ingreso ni gasto', () => {
  const dias = flujoPorDia([
    mov('2026-02-01', 900, { tipoMovimiento: 'INGRESO' }), mov('2026-02-01', -0.1), mov('2026-02-01', -0.2),
    // De este gasto le deben la mitad.
    mov('2026-02-28', -40, { propio: -20 }), mov('2026-03-01', -5), mov('2026-02-02', -7, { tipoMovimiento: 'INVERSION' }),
  ], feb)
  expect(dias).toHaveLength(28)
  expect(dias[0]).toEqual({ ingresos: 900, gastos: 0.3 })
  expect(dias[1]).toEqual({ ingresos: 0, gastos: 0 })
  expect(dias[27]).toEqual({ ingresos: 0, gastos: 20 })
})
