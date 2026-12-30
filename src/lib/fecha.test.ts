import { describe, expect, it } from 'vitest'
import { tituloDia } from './fecha'

describe('cabecera de un día', () => {
  const hoy = new Date(2027, 0, 1, 0, 30)

  it('llama por su nombre a hoy y a ayer, también al cambiar de año', () => {
    expect(tituloDia('2027-01-01', hoy)).toEqual({ titulo: 'Hoy', detalle: 'viernes, 1 de enero' })
    expect(tituloDia('2026-12-31', hoy)).toEqual({
      titulo: 'Ayer',
      detalle: 'jueves, 31 de diciembre de 2026',
    })
  })

  it('en el resto pone el día de la semana, y el año si no es el actual', () => {
    expect(tituloDia('2027-03-08', hoy)).toEqual({ titulo: 'Lunes', detalle: '8 de marzo' })
    expect(tituloDia('2026-12-28', hoy)).toEqual({
      titulo: 'Lunes',
      detalle: '28 de diciembre de 2026',
    })
  })
})
