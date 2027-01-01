import { expect, it } from 'vitest'
import { esEntornoDePruebas } from './entorno'

it('distingue local y UAT de PRO', () => {
  expect(esEntornoDePruebas('localhost')).toBe(true)
  expect(esEntornoDePruebas('you-finance-git-develop-jodrix.vercel.app')).toBe(true)
  expect(esEntornoDePruebas('you-finance.vercel.app')).toBe(false)
})
