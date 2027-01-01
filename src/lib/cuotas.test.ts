import { expect, it } from 'vitest'
import type { DeudaResponse } from '@/types/api'
import { cuotaEnMes, cuotasHastaFinDeAnio, proximaCuotaAnual } from './cuotas'

const deuda = (x: Partial<DeudaResponse>) =>
  ({ id: 1, nombreDeuda: 'Coche', cuota: 200, cantidadPendiente: 5000, frecuencia: 'MENSUAL', fechaInicio: null, fechaVencimiento: null, ...x }) as DeudaResponse
const meses = (d: DeudaResponse) => Array.from({ length: 12 }, (_, m) => cuotaEnMes(d, 2027, m))

it('la mensual toca entre el inicio y el vencimiento, los dos incluidos', () => {
  const d = deuda({ fechaInicio: '2027-03-20', fechaVencimiento: '2027-05-01' })
  expect(meses(d)).toEqual([0, 0, 200, 200, 200, 0, 0, 0, 0, 0, 0, 0])
})

it('la anual toca en el mes del inicio, o en el del vencimiento si no lo hay', () => {
  expect(meses(deuda({ frecuencia: 'ANUAL', fechaInicio: '2025-04-02', fechaVencimiento: '2030-09-02' })).indexOf(200)).toBe(3)
  expect(meses(deuda({ frecuencia: 'ANUAL', fechaVencimiento: '2030-09-02' })).indexOf(200)).toBe(8)
  expect(meses(deuda({ frecuencia: 'ANUAL' }))).not.toContain(200)
})

it('una deuda saldada no tiene cuotas', () => {
  expect(cuotaEnMes(deuda({ cantidadPendiente: 0 }), 2027, 0)).toBe(0)
})

it('hasta final de año no suma más de lo que se debe', () => {
  expect(cuotasHastaFinDeAnio(deuda({}), 2027, 9)).toBe(600)
  expect(cuotasHastaFinDeAnio(deuda({ cantidadPendiente: 450 }), 2027, 0)).toBe(450)
})

it('la próxima cuota anual puede caer en el año siguiente', () => {
  const d = deuda({ frecuencia: 'ANUAL', fechaInicio: '2025-04-02' })
  expect(proximaCuotaAnual([deuda({}), d], 2027, 10)).toMatchObject({ deuda: d, mes: '2028-04', importe: 200 })
  expect(proximaCuotaAnual([deuda({})], 2027, 10)).toBeNull()
})
