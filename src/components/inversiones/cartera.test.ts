import { describe, expect, it } from 'vitest'
import type { CuentaInversionResponse, InversionResponse } from '@/types/api'
import { agrupar, agruparReparto, cuentasDe, faltaCantidad, filasDe, totales } from './cartera'
import { resumir, ZONAS } from './clasificacion'

const cuentas = [{ id: 1, nombre: 'Bróker', efectivo: 50.1 }, { id: 2, nombre: 'P2P', efectivo: 0 }] as CuentaInversionResponse[]
const pos = (id: number, cuentaId: number | null, categoriaId: number, capitalAportado: number, capitalTotal: number, e = {}) =>
  ({ id, cuentaId, categoriaId, categoriaNombre: `Cat ${categoriaId}`, nombre: `P${id}`, capitalAportado, capitalTotal, cantidad: null, noCotiza: false, ...e }) as InversionResponse
const posiciones = [pos(1, 1, 7, 100, 120.2), pos(2, 2, 7, 10, 5), pos(3, null, 8, 1, 300)]

describe('cartera', () => {
  const todas = cuentasDe(cuentas, posiciones)
  const filas = filasDe(todas, posiciones)

  it('las posiciones sueltas van a «Sin cuenta», que solo sale si las hay', () => {
    expect(todas.map((c) => c.id)).toEqual([1, 2, 0])
    expect(cuentasDe(cuentas, posiciones.slice(0, 2))).toHaveLength(2)
  })

  it('el efectivo suma en el valor pero no en la plusvalía', () => {
    expect(totales(filas)).toMatchObject({ valor: 475.3, aportado: 111, plusvalia: 314.2, posiciones: 3 })
    expect(totales([]).pct).toBe(0)
  })

  it('agrupa por valor y deja el efectivo al final', () => {
    expect(agrupar(filas, 'categoria').map((g) => [g.nombre, g.valor])).toEqual([['Cat 8', 300], ['Cat 7', 125.2], ['Efectivo', 50.1]])
    expect(agrupar(filas, 'cuenta').map((g) => g.nombre)).toEqual(['Sin cuenta', 'Bróker', 'P2P'])
  })

  it('no pide la cantidad de lo que no cotiza', () => {
    expect(faltaCantidad(posiciones[0])).toBe(true)
    expect(faltaCantidad(pos(4, 1, 7, 1, 1, { noCotiza: true }))).toBe(false)
    expect(faltaCantidad(pos(4, 1, 7, 1, 1, { cantidad: 2 }))).toBe(false)
  })

  it('parte cada posición entre sus zonas y deja lo que falta en «Sin indicar»', () => {
    const p = [pos(1, 1, 7, 100, 200, { zonas: { EUROPA: 25, EMERGENTES: 50 } }), pos(2, 1, 7, 10, 10, { zonas: {} })]
    const grupos = agruparReparto(filasDe(cuentasDe(cuentas, p), p), 'zona')
    expect(grupos.map((g) => [g.nombre, g.valor, g.aportado])).toEqual([
      ['Emergentes', 100, 50], ['Sin zona', 50.1, 0], ['Europa', 50, 25], ['Sin indicar', 60, 35],
    ])
  })

  it('los redondeos de la ficha se reparten sobre 100: ni sobra valor ni sale «Sin indicar»', () => {
    for (const zonas of [{ EUROPA: 60.2, EMERGENTES: 40.1 }, { EUROPA: 59.8, EMERGENTES: 40 }]) {
      const p = [pos(1, 1, 7, 100, 200, { zonas })]
      const g = agruparReparto(filasDe(cuentasDe(cuentas, p), p), 'zona').filter((x) => x.clave !== 'NINGUNA')
      expect(g.map((x) => x.nombre)).toEqual(['Europa', 'Emergentes'])
      expect(g.reduce((a, x) => a + x.valor, 0)).toBeCloseTo(200, 2)
    }
    expect(resumir({ EUROPA: 100, EMERGENTES: 3 }, ZONAS, (n) => n.toFixed(1))!.mayor).toBe('Europa 97.1')
    expect(resumir({ EUROPA: 70 }, ZONAS, String)!.mayor).toBe('Europa 70')
  })

  it('el efectivo está en la divisa de la app', () => {
    const p = [pos(1, 1, 7, 100, 200, { divisa: 'USD' })]
    expect(agruparReparto(filasDe(cuentasDe(cuentas, p), p), 'divisa').map((g) => [g.nombre, g.valor])).toEqual([['Dólar', 200], ['Euro', 50.1]])
  })
})
