import { describe, expect, it } from 'vitest'
import type { EvolucionPatrimonio } from '@/types/api'
import { cambio, enumerar, hace, ordenarGrupos } from './comun'

const ev = {
  inicioPedido: '2026-10-01',
  fechas: ['2026-10-01', '2026-10-02', '2026-10-03'],
} as EvolucionPatrimonio

describe('cambio de un periodo', () => {
  it('compara el primer día con el último', () => {
    expect(cambio(ev, [100, 0, 150], 'en 1 mes')).toEqual({ importe: 50, pct: 50, frase: 'en 1 mes' })
  })
  it('si faltan los primeros días, dice desde cuándo compara', () => {
    expect(cambio(ev, [null, 100, 90], 'en 1 mes')?.frase).toMatch(/^desde el 2 oct/)
  })
  it('sin nada anterior con lo que comparar no se inventa un cambio', () => {
    expect(cambio(ev, [null, null, 90], 'x')).toBeNull()
    expect(cambio(ev, [null, null, null], 'x')).toBeNull()
    expect(cambio(ev, undefined, 'x')).toBeNull()
  })
  it('partiendo de cero no hay porcentaje', () => {
    expect(cambio(ev, [0, 1, 90], 'x')).toMatchObject({ importe: 90, pct: null })
  })
})

it('las deudas van al final, también las de un grupo propio', () => {
  const g = (clave: string, id: number | null, deDeudas: boolean) => ({ clave, id, nombre: id ? clave : null, deDeudas })
  const lista = ordenarGrupos([g('CORRIENTE', null, false), g('INVERSION', null, false), g('DEUDA', null, true), g('g-1', 1, true), g('g-2', 2, false)])
  expect(lista.map((x) => x.clave)).toEqual(['CORRIENTE', 'INVERSION', 'g-2', 'DEUDA', 'g-1'])
  expect(new Set(lista.map((x) => x.color)).size).toBe(5)
})

it('dice hace cuánto y enumera', () => {
  expect(hace('2026-10-14', '2026-10-15')).toBe('ayer')
  expect(hace('2026-10-05', '2026-10-15')).toBe('hace 10 días')
  expect(hace(null)).toBe('sin movimientos')
  expect(enumerar(['Broker', '', 'Coche'])).toBe('Broker, las posiciones sin cuenta y Coche')
  expect(enumerar(['a', 'b', 'c', 'd'])).toBe('a, b y 2 más')
})
