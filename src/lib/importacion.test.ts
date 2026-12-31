import { describe, expect, it } from 'vitest'
import { crearVistas, transferenciasEntre, type Archivo, type CuentaDeImportar } from './importacion'
import type { MovimientoLeido } from './importarCsv'

const cuenta = (id: number, nombre: string): CuentaDeImportar => ({ id, nombre, saldo: 0, inversion: false, huchas: { existentes: [], libre: 0, enHuchas: 0 } })
const CUENTAS = [cuenta(1, 'Uno'), cuenta(2, 'Dos'), cuenta(3, 'Tres')]
const m = (linea: number, dia: number, importe: number, mas: Partial<MovimientoLeido> = {}): MovimientoLeido => ({
  linea, fecha: `2026-12-${String(dia).padStart(2, '0')}`, importe, descripcion: 'Ana', deHucha: false, posibleRepetido: false, parejas: [], recordada: null, ...mas,
})
let n = 0
const archivo = (cuentaId: number, movimientos: MovimientoLeido[], mas: Partial<Archivo> = {}): Archivo => ({
  id: ++n, file: new File([], 'a.csv'), cuentaId, desde: '', lectura: { movimientos, avisos: [] }, leyendo: false, error: '', previstas: [], ...mas,
})
const pares = (archivos: Archivo[], noSon: string[] = []) =>
  transferenciasEntre(crearVistas(archivos, CUENTAS), new Set(noSon)).map((t) => `${t.sale.v.cuenta.nombre} ${t.sale.l.m.linea} > ${t.entra.v.cuenta.nombre} ${t.entra.l.m.linea}${t.segura ? ' !' : ''}`)

describe('transferenciasEntre', () => {
  it('empareja una a una, primero las de fecha más cercana', () => {
    expect(pares([archivo(1, [m(1, 1, -50), m(2, 4, -50)]), archivo(2, [m(1, 4, 50), m(2, 2, 50), m(3, 5, 50)])])).toEqual(['Uno 1 > Dos 2', 'Uno 2 > Dos 1'])
  })
  it.each([
    ['otro importe', m(1, 1, 50.01)],
    ['el mismo signo', m(1, 1, -50)],
    ['más de tres días', m(1, 5, 50)],
    ['ya importada', m(1, 1, 50, { posibleRepetido: true })],
    ['de una hucha', m(1, 1, 50, { deHucha: true })],
    ['de una hucha, según el texto', m(1, 1, 50, { descripcion: 'Al Pocket EUR Casa desde EUR' })],
  ])('no empareja con %s', (_, otra) => {
    expect(pares([archivo(1, [m(1, 1, -50)]), archivo(2, [otra])])).toEqual([])
  })
  it('no empareja dentro de la misma cuenta ni con lo anterior a «Importar desde»', () => {
    expect(pares([archivo(1, [m(1, 1, -50)]), archivo(1, [m(1, 1, 50)])])).toEqual([])
    expect(pares([archivo(1, [m(1, 1, -50)]), archivo(2, [m(1, 1, 50)], { desde: '2026-12-02' })])).toEqual([])
  })
  it('si el texto nombra otra cuenta, manda el texto; si la recuerda, viene segura', () => {
    const tres = archivo(3, [m(1, 3, 50)])
    expect(pares([archivo(1, [m(1, 1, -50, { descripcion: 'Transferencia a Tres' })]), archivo(2, [m(1, 1, 50)]), tres])).toEqual(['Uno 1 > Tres 1 !'])
    expect(pares([archivo(1, [m(1, 1, -50, { recordada: { id: 1, cuentaId: 3 } })]), archivo(2, [m(1, 1, 50)]), tres])).toEqual(['Uno 1 > Tres 1 !'])
  })
  it('si se descarta una, prueba con la siguiente', () => {
    const a = archivo(1, [m(1, 1, -50)])
    const b = archivo(2, [m(1, 1, 50), m(2, 2, 50)])
    expect(pares([a, b], [`${a.id}:1>${b.id}:1`])).toEqual(['Uno 1 > Dos 2'])
  })
})

describe('dos archivos de la misma cuenta', () => {
  it('lo que comparten sale repetido solo en el segundo, contando cuántas veces', () => {
    const v = crearVistas([archivo(1, [m(1, 1, -5), m(2, 2, -3)]), archivo(1, [m(1, 2, -3), m(2, 2, -3), m(3, 3, -1)])], CUENTAS)
    expect(v.map((x) => x.lineas.map((l) => l.m.posibleRepetido))).toEqual([[false, false], [true, false, false]])
  })
})
