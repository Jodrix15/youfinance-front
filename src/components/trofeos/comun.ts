import { useTranslation } from 'react-i18next'
import type { AvisosTrofeos, PistaCodigo, PistaTrofeos, Trofeo, TrofeosResponse } from '@/types/api'

/** Dónde se trabaja cada pista: el botón «Ir a…» del detalle. */
export const DESTINO: Record<PistaCodigo, [ruta: string, texto: string]> = {
  PASOS: ['/cuentas', 'nav.cuentas'],
  MOVIMIENTOS: ['/movimientos', 'nav.movimientos'],
  APUNTADOS: ['/movimientos', 'nav.movimientos'],
  AHORRO_MES: ['/', 'nav.dashboard'],
  TASA_AHORRO: ['/', 'nav.dashboard'],
  MESES_AHORRANDO: ['/', 'nav.dashboard'],
  COLCHON: ['/cuentas', 'nav.cuentas'],
  INVERSIONES: ['/inversiones', 'nav.inversiones'],
  DIVERSIFICACION: ['/inversiones', 'nav.inversiones'],
  DEUDAS: ['/deudas', 'nav.deudas'],
  HUCHAS: ['/huchas', 'nav.huchas'],
}
/** Cada primer paso se da en un sitio distinto. */
export const DESTINO_PASO: Record<string, [ruta: string, texto: string]> = {
  PASOS_RECURRENTE: ['/recurrentes', 'nav.recurrentes'],
  PASOS_PRESUPUESTO: ['/presupuestos', 'nav.presupuestos'],
}

const PORCENTAJES: PistaCodigo[] = ['AHORRO_MES', 'TASA_AHORRO', 'INVERSIONES', 'DEUDAS']
export const esPorcentaje = (p: PistaTrofeos) => PORCENTAJES.includes(p.codigo)

export interface ConPista {
  pista: PistaTrofeos
  trofeo: Trofeo
}

export const todos = (pistas: PistaTrofeos[]): ConPista[] =>
  pistas.flatMap((pista) => pista.trofeos.map((trofeo) => ({ pista, trofeo })))

export const buscar = (pistas: PistaTrofeos[], codigos: string[]): ConPista[] =>
  todos(pistas).filter((x) => codigos.includes(x.trofeo.codigo))

/**
 * Por dónde va, redondeado hacia abajo: así nunca pone «20 de 20» en uno que aún no se ha
 * conseguido. El colchón lleva un decimal.
 */
export function actual(p: PistaTrofeos): number | null {
  if (p.actual == null) return null
  const d = p.codigo === 'COLCHON' ? 10 : 1
  return Math.floor(Number(p.actual) * d + 1e-6) / d
}

/** El que toca ahora: el primero sin conseguir o en pausa. */
export const siguiente = (p: PistaTrofeos): Trofeo | undefined =>
  p.trofeos.find((t) => t.estado === 'SIN_CONSEGUIR' || t.estado === 'EN_PAUSA')

/** De 0 a 100; null si no va por cantidad o aún no se sabe. */
export function avance(p: PistaTrofeos, t: Trofeo): number | null {
  const a = actual(p)
  if (t.objetivo == null || a == null) return null
  return Math.max(0, Math.min(100, (a / t.objetivo) * 100))
}

/** El trofeo al que le falta menos, entre los siguientes de cada pista. */
export function masCerca(pistas: PistaTrofeos[]): (ConPista & { avance: number }) | null {
  let mejor: (ConPista & { avance: number }) | null = null
  for (const pista of pistas) {
    const trofeo = siguiente(pista)
    const a = trofeo && avance(pista, trofeo)
    if (trofeo && a && a > (mejor?.avance ?? 0)) mejor = { pista, trofeo, avance: a }
  }
  return mejor
}

export const hayAvisos = (a: AvisosTrofeos) => a.trofeos.length > 0 || a.nivelAhora > a.nivelAntes

/** Avisos de ejemplo, para verlos sin esperar a conseguir nada. Solo en local y UAT. */
export const AVISOS_DE_PRUEBA = {
  uno: { primeraVez: false, trofeos: ['MOVIMIENTOS_1000'], nivelAntes: 6, nivelAhora: 6 },
  rango: { primeraVez: false, trofeos: ['MESES_AHORRANDO_12'], nivelAntes: 6, nivelAhora: 7 },
  varios: {
    primeraVez: false,
    trofeos: ['MOVIMIENTOS_1000', 'APUNTADOS_24', 'MESES_AHORRANDO_12', 'COLCHON_6', 'INVERSIONES_10', 'HUCHAS_3'],
    nivelAntes: 6,
    nivelAhora: 8,
  },
  primerDia: {
    primeraVez: true,
    trofeos: [
      'PASOS_CUENTA', 'PASOS_RECURRENTE', 'MOVIMIENTOS_1', 'MOVIMIENTOS_100', 'MOVIMIENTOS_500', 'APUNTADOS_3',
      'APUNTADOS_12', 'AHORRO_MES_5', 'AHORRO_MES_10', 'AHORRO_MES_20', 'TASA_AHORRO_5', 'TASA_AHORRO_10',
      'MESES_AHORRANDO_3', 'MESES_AHORRANDO_6', 'MESES_AHORRANDO_9', 'COLCHON_1', 'COLCHON_2', 'COLCHON_3',
      'INVERSIONES_PRIMERA', 'INVERSIONES_5', 'DIVERSIFICACION_3', 'DEUDAS_25', 'HUCHAS_PRIMERA', 'HUCHAS_1',
    ],
    nivelAntes: 1,
    nivelAhora: 6,
  },
} satisfies Record<string, AvisosTrofeos>
export type AvisoDePrueba = keyof typeof AVISOS_DE_PRUEBA

export const nombreRango = (datos: TrofeosResponse, nivel: number) =>
  datos.rangos.find((r) => r.nivel === nivel)?.nombre ?? ''

/** Textos que se repiten en la lista, el panel y la ventana. */
export function useTextos() {
  const { t, i18n } = useTranslation()
  const num = (n: number) => new Intl.NumberFormat(i18n.language, { useGrouping: 'always' } as object).format(n)
  /** «3 meses», «20 %». */
  const cantidad = (p: PistaTrofeos, n: number) => t(`trofeos.cantidad.${p.codigo}`, { count: n, n: num(n) })
  const mes = (fecha: string, largo = false) =>
    new Intl.DateTimeFormat(i18n.language, { month: largo ? 'long' : 'short', year: 'numeric' }).format(
      new Date(`${fecha.slice(0, 7)}-01T00:00`),
    )
  return {
    t,
    num,
    cantidad,
    /** «ene 2026» */
    mes,
    soloMes: (fecha: string, largo = false) =>
      new Intl.DateTimeFormat(i18n.language, { month: largo ? 'long' : 'short' }).format(
        new Date(`${fecha.slice(0, 7)}-01T00:00`),
      ),
    pista: (p: PistaTrofeos) => t(`trofeos.pistas.${p.codigo}.nombre`),
    /** Nombre entero: «Ahorrar el 20 % en un mes». */
    nombre: ({ pista: p, trofeo }: ConPista) =>
      t([`trofeos.items.${trofeo.codigo}`, `trofeos.items.${p.codigo}`], { n: num(trofeo.objetivo ?? 0) }),
    /** Lo que va bajo la medalla: «20 %», «100», «Cuenta». */
    corto: ({ pista: p, trofeo }: ConPista) =>
      trofeo.objetivo == null
        ? t(`trofeos.cortos.${trofeo.codigo}`)
        : num(trofeo.objetivo) + (esPorcentaje(p) ? ' %' : ''),
    /** «8 de 10 %» */
    deTanto: (p: PistaTrofeos, trofeo: Trofeo) =>
      t('trofeos.de', { a: num(actual(p) ?? 0), b: cantidad(p, trofeo.objetivo ?? 0) }),
    /** «Faltan 2 puntos»; null si ya llega. */
    faltan: (p: PistaTrofeos, trofeo: Trofeo) => {
      const n = Math.round(((trofeo.objetivo ?? 0) - (actual(p) ?? 0)) * 10) / 10
      if (n <= 0) return null
      const que = esPorcentaje(p) ? t('trofeos.cantidad.puntos', { count: n, n: num(n) }) : cantidad(p, n)
      return t('trofeos.faltan', { count: n, que })
    },
  }
}
