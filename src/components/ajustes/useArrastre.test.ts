import { expect, it } from 'vitest'
import { mover, ponerCategoria, ponerGrupo, type Seccion } from './useArrastre'

const inicio: Seccion[] = [
  { grupoId: 1, categorias: [10, 11] },
  { grupoId: 2, categorias: [] },
  { grupoId: null, categorias: [12] },
]
const corto = (x: Seccion[]) => x.map((s) => `${s.grupoId ?? '-'}:${s.categorias}`).join(' ')

it('una categoría cambia de sitio y de grupo sin perderse ni repetirse', () => {
  expect(corto(ponerCategoria(inicio, 11, 1, 0))).toBe('1:11,10 2: -:12')
  expect(corto(ponerCategoria(inicio, 12, 2, 0))).toBe('1:10,11 2:12 -:')
  expect(corto(ponerCategoria(inicio, 10, null, 1))).toBe('1:11 2: -:12,10')
})

it('las que no tienen grupo se quedan al final aunque se muevan los grupos', () => {
  expect(corto(ponerGrupo(inicio, 1, 1))).toBe('2: 1:10,11 -:12')
  expect(corto(mover(inicio, { clase: 'grupo', id: 2 }, -1))).toBe('2: 1:10,11 -:12')
  expect(mover(inicio, { clase: 'grupo', id: 2 }, 1)).toBe(inicio)
})

it('con las flechas pasa al grupo de al lado al llegar al borde, y para en los extremos', () => {
  const cat = (id: number) => ({ clase: 'categoria', id }) as const
  expect(corto(mover(inicio, cat(10), 1))).toBe('1:11,10 2: -:12')
  expect(corto(mover(inicio, cat(11), 1))).toBe('1:10 2:11 -:12')
  expect(corto(mover(inicio, cat(12), -1))).toBe('1:10,11 2:12 -:')
  expect(mover(inicio, cat(10), -1)).toBe(inicio)
  expect(mover(inicio, cat(12), 1)).toBe(inicio)
})
