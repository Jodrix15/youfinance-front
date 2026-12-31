import type { Divisa, SectorInversion, ZonaInversion } from '@/types/api'

interface Opcion<T extends string> {
  value: T
  label: string
  color: string
}

export const DIVISAS: Opcion<Divisa>[] = [
  { value: 'EUR', label: 'Euro', color: '#1d9e75' },
  { value: 'USD', label: 'Dólar', color: '#2f81f7' },
  { value: 'GBP', label: 'Libra', color: '#8b7ec8' },
  { value: 'JPY', label: 'Yen', color: '#d29922' },
  { value: 'CHF', label: 'Franco suizo', color: '#39a0a8' },
  { value: 'OTRA', label: 'Otra divisa', color: '#d85a30' },
]

const GRIS_CLARO = '#8b949e'

export const ZONAS: Opcion<ZonaInversion>[] = [
  { value: 'NORTEAMERICA', label: 'Norteamérica', color: '#2f81f7' },
  { value: 'EUROPA', label: 'Europa', color: '#1d9e75' },
  { value: 'JAPON_PACIFICO', label: 'Japón y Pacífico', color: '#d29922' },
  { value: 'EMERGENTES', label: 'Emergentes', color: '#8b7ec8' },
  { value: 'NINGUNA', label: 'Sin zona', color: GRIS_CLARO },
]

export const SECTORES: Opcion<SectorInversion>[] = [
  { value: 'TECNOLOGIA', label: 'Tecnología', color: '#2f81f7' },
  { value: 'FINANZAS', label: 'Finanzas', color: '#1d9e75' },
  { value: 'SALUD', label: 'Salud', color: '#d4537e' },
  { value: 'CONSUMO', label: 'Consumo', color: '#d29922' },
  { value: 'INDUSTRIA', label: 'Industria', color: '#8b7ec8' },
  { value: 'COMUNICACIONES', label: 'Comunicaciones', color: '#39a0a8' },
  { value: 'ENERGIA_MATERIALES', label: 'Energía y materiales', color: '#d85a30' },
  { value: 'OTROS', label: 'Otros sectores', color: '#6e7fd1' },
  { value: 'NINGUNO', label: 'Sin sector', color: GRIS_CLARO },
]

/** Lo que se rellena en el formulario para lo que no es de ninguna zona o sector. */
export const NO_TIENE = 'No tiene (oro, cripto…)'

/**
 * Las partes que se enseñan. Las fichas redondean y pueden sumar 99,8 o 100,3: entonces se reparten
 * sobre 100 exacto. Si falta más, se quedan como están y el resto es «Sin indicar».
 */
export function sobre100<T extends string>(partes: Partial<Record<T, number>>): Partial<Record<T, number>> {
  const l = Object.entries(partes) as [T, number][]
  const suma = l.reduce((a, [, n]) => a + Number(n), 0)
  if (suma < 99.5) return partes
  return Object.fromEntries(l.map(([k, n]) => [k, (Number(n) * 100) / suma])) as Partial<Record<T, number>>
}

/** «Norteamérica 70 % y 2 más», de mayor a menor; null si no se ha indicado nada. */
export function resumir<T extends string>(escritas: Partial<Record<T, number>>, opciones: Opcion<T>[], pct: (n: number) => string) {
  const partes = sobre100(escritas)
  const l = opciones.filter((o) => partes[o.value]).sort((a, b) => Number(partes[b.value]) - Number(partes[a.value]))
  if (!l.length) return null
  return { mayor: `${l[0].label} ${pct(Number(partes[l[0].value]))}`, mas: l.length - 1 }
}
