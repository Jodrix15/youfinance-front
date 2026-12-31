import { describe, expect, it } from 'vitest'
import { prepararLineas } from './reconocerTraspasos'

const HUCHAS = [{ id: 1, nombre: 'Viaje' }, { id: 2, nombre: 'Viaje a Japón' }, { id: 3, nombre: 'Casa' }, { id: 4, nombre: '✈️' }]
const CUENTAS = [{ id: 8, nombre: 'BBVA' }, { id: 9, nombre: 'Trade Republic' }]
const linea = (descripcion: string, mas = {}) => ({ linea: 1, fecha: '2026-12-28', importe: -50, descripcion, deHucha: false, posibleRepetido: false, parejas: [], recordada: null, ...mas })
const de = (descripcion: string, huchas = HUCHAS) => prepararLineas([linea(descripcion)], huchas, CUENTAS).reconocidas[1]

describe('huchas', () => {
  it.each([
    ['To pocket EUR Viaje from EUR', 1],
    ['A la hucha VIAJE', 1],
    ['Traspaso a viaje a japon', 2],
    ['Transferencia desde Casa', 3],
  ])('elige sola la de «%s»', (texto, id) => {
    expect(de(texto)).toMatchObject({ destino: `huc:${id}`, segura: true })
  })
  it.each(['Casa Paco', 'Transferencia a Casa Rural SL', 'Viaje', 'Pago en Casa del Libro'])(
    'solo la ofrece en «%s», que puede ser un gasto',
    (texto) => {
      expect(de(texto).segura).toBe(false)
      expect(de(texto).titulo).toBeUndefined()
    },
  )
  it.each(['Casablanca', 'Mercado central', 'De Viaje a Casa', ''])('no reconoce nada en «%s»', (texto) => {
    expect(de(texto)).toBeUndefined()
  })

  describe('con el nombre que da el banco', () => {
    const con = (...nombres: string[]) =>
      de('Al Pocket EUR Japón (Viajes) desde EUR', nombres.map((nombre, i) => ({ id: i + 1, nombre })))
    it.each(['Japón (Viajes)', 'japon', 'JAPÓN', 'Japón viajes'])('elige la hucha si se llama «%s»', (nombre) => {
      expect(con('Regalos', nombre)).toEqual({ destino: 'huc:2', segura: true, titulo: 'Japón (Viajes)', entra: true })
    })
    it('entre «Viajes» y «Japón» elige lo que va fuera del paréntesis', () => {
      expect(con('Viajes', 'Japón')).toMatchObject({ destino: 'huc:2', segura: true })
    })
    it('si solo se parece, la ofrece', () => {
      expect(con('Viaje a Japón')).toMatchObject({ destino: 'huc:1', segura: false })
    })
    it('si no existe, dice cuál es', () => {
      expect(con('Regalos')).toEqual({ segura: false, titulo: 'Japón (Viajes)', entra: true })
    })
    it('si hay dos iguales, no elige', () => {
      expect(con('Japón', 'japon')).toMatchObject({ ambigua: true, segura: false })
    })
    it('sabe cuándo sale', () => {
      expect(de('Del Pocket EUR Casa a EUR')).toMatchObject({ destino: 'huc:3', entra: false, titulo: 'Casa' })
    })
  })
})

describe('cuentas', () => {
  it('elige sola la cuenta que nombra una transferencia', () => {
    expect(de('Transferencia a BBVA')).toEqual({ destino: 'cta:8', segura: true })
    expect(de('Transfer from Trade Republic')).toEqual({ destino: 'cta:9', segura: true })
  })
  it('la ofrece si hay algo más en el texto', () => {
    expect(de('Transferencia de Ana Pérez BBVA')).toEqual({ destino: 'cta:8', segura: false })
  })
  it('no la nombra si no es un traspaso', () => {
    expect(de('Cajero BBVA')).toBeUndefined()
  })
})

describe('una retirada sin el nombre de la hucha', () => {
  const retirada = linea('Retirada del Pocket', { deHucha: true, importe: -8 })
  const leer = (l: ReturnType<typeof linea>[], huchas = HUCHAS) => prepararLineas(l, huchas, CUENTAS)
  it('no adivina cuál es, y si solo hay una la ofrece', () => {
    expect(leer([retirada]).reconocidas[1]).toEqual({ sinNombre: true, entra: false, segura: false, destino: undefined })
    expect(leer([retirada], [HUCHAS[2]]).reconocidas[1]).toMatchObject({ destino: 'huc:3', segura: false })
  })
  it('la reconoce por el texto o por el producto', () => {
    expect(leer([{ ...retirada, deHucha: false }]).reconocidas[1].sinNombre).toBe(true)
    expect(leer([linea('Otra cosa', { deHucha: true })]).reconocidas[1].sinNombre).toBe(true)
    expect(leer([linea('Intereses', { deHucha: true, importe: 1 })]).reconocidas[1]).toBeUndefined()
  })
  it('toma el nombre de la línea de la cuenta, si lo dice', () => {
    const r = leer([retirada, linea('Del Pocket EUR Casa a EUR', { linea: 2, importe: 8 })])
    expect(r.movimientos).toEqual([retirada])
    expect(r.reconocidas[1]).toMatchObject({ destino: 'huc:3', segura: true, entra: false })
  })
  it('si no lo dice, avisa en ella y no la aparta', () => {
    const r = leer([retirada, linea('Traspaso', { linea: 2, importe: 8 })])
    expect(r.apartadas).toEqual([])
    expect(r.reconocidas[2].otraMitad).toBe(true)
  })
})

describe('las dos mitades de un traspaso a una hucha', () => {
  const sale = linea('Al Pocket EUR Casa desde EUR', { linea: 1, importe: -5 })
  const entra = linea('Al Pocket EUR Casa desde EUR', { linea: 2, importe: 5 })

  it('aparta la de la cuenta', () => {
    const r = prepararLineas([sale, entra], HUCHAS, [])
    expect(r.movimientos).toEqual([entra])
    expect(r.apartadas).toEqual([sale])
  })
  it('empareja una a una: con dos iguales y una sola pareja, quedan dos', () => {
    const r = prepararLineas([entra, sale, { ...entra, linea: 3 }], HUCHAS, [])
    expect(r.movimientos.map((m) => m.linea)).toEqual([2, 3])
  })
  it('si la apartada ya estaba en la cuenta, la otra también es repetida', () => {
    expect(prepararLineas([{ ...sale, posibleRepetido: true }, entra], HUCHAS, []).movimientos[0].posibleRepetido).toBe(true)
  })
  it('sin saber cuál sobra, no aparta ninguna y avisa', () => {
    const r = prepararLineas([linea('Traspaso a Casa'), linea('Traspaso a Casa', { linea: 2, importe: 50 })], HUCHAS, [])
    expect(r.apartadas).toEqual([])
    expect(r.reconocidas[1].doble && r.reconocidas[2].doble).toBe(true)
  })
})
