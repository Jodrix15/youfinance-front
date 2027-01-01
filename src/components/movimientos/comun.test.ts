import { describe, expect, it } from 'vitest'
import type { Movimiento, MovimientoDeHucha } from '@/types/api'
import { deLaPagina, juntar, textoHucha } from './comun'

const h = (id: number, fecha: string, mas = {}) =>
  ({ id, huchaId: 1, huchaNombre: 'Viaje', fecha, importe: 10, descripcion: null, origen: 'ASIGNADO', desde: null, ...mas }) as MovimientoDeHucha
const ids = (l: MovimientoDeHucha[]) => l.map((x) => x.id)
const sinFechas = { desde: '', hasta: '' }

describe('los movimientos de huchas en la lista de su cuenta', () => {
  const todos = [h(1, '2026-05-20'), h(2, '2026-05-10'), h(3, '2026-05-08'), h(4, '2026-05-05'), h(5, '2026-04-01')]

  it('salen una sola vez y en todas las páginas, también los que caen entre dos', () => {
    // Página 1: del 15 al 10. Página 2: del 7 (empieza) al 5. Página 3: desde el 5.
    const p1 = deLaPagina(todos, { ...sinFechas, dir: 'desc', siguiente: '2026-05-07' })
    const p2 = deLaPagina(todos, { ...sinFechas, dir: 'desc', primera: '2026-05-07', siguiente: '2026-05-05' })
    const p3 = deLaPagina(todos, { ...sinFechas, dir: 'desc', primera: '2026-05-05' })
    expect([ids(p1), ids(p2), ids(p3)]).toEqual([[1, 2, 3], [], [4, 5]])
  })

  it('también de más antiguo a más reciente', () => {
    const p1 = deLaPagina(todos, { ...sinFechas, dir: 'asc', siguiente: '2026-05-08' })
    const p2 = deLaPagina(todos, { ...sinFechas, dir: 'asc', primera: '2026-05-08' })
    expect([ids(p1), ids(p2)]).toEqual([[4, 5], [1, 2, 3]])
  })

  it('respeta las fechas elegidas', () => {
    expect(ids(deLaPagina(todos, { desde: '2026-05-05', hasta: '2026-05-10', dir: 'desc' }))).toEqual([2, 3, 4])
  })

  it('van en su día, detrás de los de la cuenta', () => {
    const m = (id: number, fechaTransaccion: string) => ({ id, fechaTransaccion }) as Movimiento
    const orden = juntar([m(7, '2026-05-10'), m(8, '2026-05-01')], [h(2, '2026-05-10'), h(4, '2026-05-05')])
    expect(orden.map((x) => x.m?.id ?? `h${x.h?.id}`)).toEqual([7, 'h2', 'h4', 8])
  })

  it('dice de qué hucha viene si pasa de una a otra', () => {
    expect(textoHucha(h(1, '2026-05-01', { desde: 'Regalos' }))).toBe('A la hucha Viaje, desde Regalos')
    expect(textoHucha(h(1, '2026-05-01', { importe: -5 }))).toBe('De la hucha Viaje')
  })
})
