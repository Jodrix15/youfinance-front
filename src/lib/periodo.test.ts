import { expect, it } from 'vitest'
import { CUALQUIER_FECHA, periodosHechos, tituloPeriodo, vecino } from './periodo'

const hechos = (hoy: Date) => Object.fromEntries(periodosHechos(hoy).map((h) => [h.nombre, h.periodo]))

it('los periodos hechos incluyen hoy y cambian bien de año', () => {
  const enero = hechos(new Date(2027, 0, 31))
  expect(enero['Este mes']).toEqual({ desde: '2027-01-01', hasta: '2027-01-31' })
  expect(enero['Mes pasado']).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' })
  expect(enero['Últimos 7 días']).toEqual({ desde: '2027-01-25', hasta: '2027-01-31' })
  expect(enero['Año pasado']).toEqual({ desde: '2026-01-01', hasta: '2026-12-31' })
  // Un 31, el mes pasado no puede saltarse a otro.
  expect(hechos(new Date(2026, 2, 31))['Mes pasado']).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' })
})

it('pasa al mes o al año de al lado, y solo si es uno entero', () => {
  expect(vecino({ desde: '2026-12-01', hasta: '2026-12-31' }, 1)).toEqual({ desde: '2027-01-01', hasta: '2027-01-31' })
  expect(vecino({ desde: '2026-01-01', hasta: '2026-12-31' }, -1)).toEqual({ desde: '2025-01-01', hasta: '2025-12-31' })
  expect(vecino({ desde: '2026-12-02', hasta: '2026-12-31' }, 1)).toBeUndefined()
  expect(vecino(CUALQUIER_FECHA, 1)).toBeUndefined()
})

it.each([
  ['2026-12-01', '2026-12-31', 'Diciembre 2026'],
  ['2026-01-01', '2026-12-31', '2026'],
  ['', '', 'Cualquier fecha'],
  ['2026-12-03', '2026-12-10', '3 dic – 10 dic 2026'],
  ['2026-12-28', '2027-01-03', '28 dic 2026 – 3 ene 2027'],
  ['2026-12-03', '2026-12-03', '3 dic 2026'],
  ['2026-12-03', '', 'Desde el 3 dic 2026'],
  ['', '2026-12-03', 'Hasta el 3 dic 2026'],
])('de «%s» a «%s» se llama %s', (desde, hasta, titulo) => {
  expect(tituloPeriodo({ desde, hasta })).toBe(titulo)
})
