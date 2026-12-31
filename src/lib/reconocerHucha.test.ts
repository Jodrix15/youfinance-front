import { describe, expect, it } from 'vitest'
import { reconocerHuchas } from './reconocerHucha'

const HUCHAS = [{ id: 1, nombre: 'Viaje' }, { id: 2, nombre: 'Viaje a Japón' }, { id: 3, nombre: 'Casa' }, { id: 4, nombre: '✈️' }]
const linea = (descripcion: string, mas = {}) => ({ linea: 1, fecha: '2026-12-28', importe: -50, descripcion, posibleRepetido: false, ...mas })
const de = (descripcion: string, mas = {}) => reconocerHuchas([linea(descripcion, mas)], HUCHAS)[1]

describe('reconocerHuchas', () => {
  it.each([
    ['To pocket EUR Viaje from EUR', 1],
    ['A la hucha VIAJE', 1],
    ['Traspaso a viaje a japon', 2],
    ['Transferencia desde Casa', 3],
  ])('elige sola la hucha en «%s»', (texto, huchaId) => {
    expect(de(texto)).toEqual({ huchaId, segura: true })
  })

  it.each(['Casa Paco', 'Transferencia a Casa Rural SL', 'Viaje', 'Agencia de viaje', 'Pago en Casa del Libro'])(
    'solo la ofrece en «%s», que puede ser un gasto',
    (texto) => expect(de(texto)?.segura).toBe(false),
  )

  it.each(['Casablanca', 'Mercado central', 'To pocket', ''])('no reconoce nada en «%s»', (texto) => {
    expect(de(texto)).toBeUndefined()
  })

  it('no elige una posible repetida', () => {
    expect(de('To pocket Viaje', { posibleRepetido: true })).toEqual({ huchaId: 1, segura: false })
  })

  it('no elige ninguna de las dos mitades del mismo traspaso', () => {
    const r = reconocerHuchas([linea('To pocket Viaje'), linea('To pocket Viaje', { linea: 2, importe: 50 })], HUCHAS)
    expect(r[1]).toEqual({ huchaId: 1, segura: false, doble: true })
    expect(r[2]).toEqual({ huchaId: 1, segura: false, doble: true })
  })

  it('no elige si salen dos huchas', () => {
    expect(de('De Viaje a Casa')).toBeUndefined()
  })

  describe('con el nombre que da el banco', () => {
    const con = (...nombres: string[]) =>
      reconocerHuchas([linea('Al Pocket EUR Japón (Viajes)')], nombres.map((nombre, i) => ({ id: i + 1, nombre })))[1]

    it.each(['Japón (Viajes)', 'japon', 'JAPÓN', 'Japón viajes'])('elige la hucha si se llama «%s»', (nombre) => {
      expect(con('Regalos', nombre)).toEqual({ huchaId: 2, segura: true })
    })
    it('entre «Viajes» y «Japón» elige lo que va fuera del paréntesis', () => {
      expect(con('Viajes', 'Japón')).toEqual({ huchaId: 2, segura: true })
    })
    it('si solo se parece, la ofrece', () => {
      expect(con('Viaje a Japón')).toEqual({ huchaId: 1, segura: false })
    })
    it('si se parece a dos o a ninguna, no dice nada', () => {
      expect(con('Japón 2027', 'Viajes')).toBeUndefined()
      expect(con('Regalos')).toBeUndefined()
    })
  })
})
