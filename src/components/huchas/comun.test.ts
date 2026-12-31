import { describe, expect, it } from 'vitest'
import type { ApunteHucha, Hucha } from '@/types/api'
import { cuando, historia, importeDe, porMeses, vistaPrevia } from './comun'

const HOY = '2026-12-31'
const nueva = { nombre: 'Viaje', imagen: 'viaje', meta: 3000, fechaMeta: '2027-06', aportacionMes: 350, bajaAlGastar: false, guardado: 1050 }

describe('vistaPrevia', () => {
  it('dice si se llega con lo que se piensa apartar', () => {
    expect(vistaPrevia(nueva, HOY)).toMatchObject({ falta: 1950, haceFaltaMes: 325, estado: 'EN_PLAZO', mesesDeDiferencia: null })
    expect(vistaPrevia({ ...nueva, aportacionMes: 650 }, HOY)).toMatchObject({ estado: 'ADELANTADA', mesesDeDiferencia: 3 })
    const tarde = vistaPrevia({ ...nueva, aportacionMes: 300 }, HOY)
    expect(tarde).toMatchObject({ estado: 'EN_RIESGO', mesesDeDiferencia: 1 })
    expect(cuando(tarde)).toBe('Junio de 2027 (1 mes tarde)')
  })

  it('sin fecha o sin aportación no dice cómo va', () => {
    expect(vistaPrevia({ ...nueva, fechaMeta: null }, HOY)).toMatchObject({ estado: null, haceFaltaMes: null })
    expect(vistaPrevia({ ...nueva, aportacionMes: null }, HOY)).toMatchObject({ estado: null, haceFaltaMes: 325 })
  })

  it('distingue la conseguida de la que se ha pasado de fecha', () => {
    expect(vistaPrevia({ ...nueva, guardado: 3000 }, HOY).estado).toBe('CONSEGUIDA')
    expect(vistaPrevia({ ...nueva, fechaMeta: '2026-12' }, HOY).estado).toBe('FUERA_DE_PLAZO')
  })

  it('redondea hacia arriba sin arrastrar decimales', () => {
    expect(vistaPrevia({ ...nueva, meta: 100, guardado: 0, fechaMeta: '2027-03' }, HOY).haceFaltaMes).toBe(33.34)
    expect(vistaPrevia({ ...nueva, meta: 0.3, guardado: 0, fechaMeta: '2027-03', aportacionMes: 0.1 }, HOY).estado).toBe('EN_PLAZO')
  })
})

it('lee un importe escrito', () => {
  expect([importeDe(' '), importeDe('12,345'), importeDe('-1'), importeDe('x')]).toEqual([null, 12.35, NaN, NaN])
})

describe('gráficos', () => {
  const apunte = (fecha: string, importe: number, mas: Partial<ApunteHucha> = {}): ApunteHucha => ({
    movimientoId: 1, transaccionId: null, fecha, importe, descripcion: null, origen: 'ASIGNADO', enPresupuesto: true, otraHucha: null, categoria: null, ...mas,
  })
  const apuntes = [
    apunte('2026-12-05', 100),
    apunte('2026-12-04', -30, { movimientoId: null, transaccionId: 9, origen: null }),
    apunte('2026-11-03', 200, { origen: 'INICIAL' }),
  ]
  const hucha = { meta: 500, falta: 200, avance: 300, aportacionMes: 150, fechaMeta: null, bajaAlGastar: false, todaLaCuenta: false, archivadaEl: null } as Hucha

  it('la línea parte de cero, llega a lo de hoy y sigue hasta la meta', () => {
    expect(historia(hucha, 0, apuntes, HOY)).toEqual({
      fechas: ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28'],
      avance: [0, 200, 300, null, null],
      previsto: [null, null, 300, 450, 500],
    })
  })

  it('en la que baja al gastar, el gasto también cuenta', () => {
    const h = { ...hucha, bajaAlGastar: true, avance: 270, falta: 0 } as Hucha
    expect(historia(h, 0, [...apuntes, apunte('2026-10-01', 0)], '2026-12-31').avance).toEqual([0, 0, 200, 270])
  })

  it('por meses, solo lo que se aparta', () => {
    expect(porMeses(hucha, apuntes, 2, HOY)).toEqual([{ mes: '2026-11', importe: 0 }, { mes: '2026-12', importe: 100 }])
  })
})
