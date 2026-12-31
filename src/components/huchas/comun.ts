import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import type { ApunteHucha, EstadoHucha, Hucha, NuevaHucha } from '@/types/api'

export const ESTADO: Record<EstadoHucha, { texto: string; mal: boolean }> = {
  CONSEGUIDA: { texto: 'Conseguida', mal: false },
  ADELANTADA: { texto: 'Adelantada', mal: false },
  EN_PLAZO: { texto: 'En plazo', mal: false },
  EN_RIESGO: { texto: 'En riesgo', mal: true },
  FUERA_DE_PLAZO: { texto: 'Fuera de plazo', mal: true },
}

export const redondear = (n: number) => Math.round(n * 100) / 100

const mesAnio = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })
/** «2027-06» → «junio de 2027». */
export function mesTexto(clave: string): string {
  const [a, m] = clave.split('-').map(Number)
  return mesAnio.format(new Date(a, m - 1, 1))
}

/** Lo que se enseña de una hucha, también de una que todavía no se ha creado. */
export type Vista = Pick<
  Hucha,
  'nombre' | 'imagen' | 'meta' | 'fechaMeta' | 'aportacionMes' | 'avance' | 'falta' | 'haceFaltaMes' | 'estado' | 'mesesDeDiferencia'
>

/** «Junio de 2027 (2 meses antes)», «Sin fecha» o «Sin meta». */
export function cuando(h: Vista): string {
  if (h.meta == null) return 'Sin meta'
  if (!h.fechaMeta) return 'Sin fecha'
  const mes = mesTexto(h.fechaMeta)
  const n = h.mesesDeDiferencia
  const dif = n ? ` (${n} ${n === 1 ? 'mes' : 'meses'} ${h.estado === 'ADELANTADA' ? 'antes' : 'tarde'})` : ''
  return mes.charAt(0).toUpperCase() + mes.slice(1) + dif
}

export const porcentaje = (h: Pick<Vista, 'meta' | 'avance'>) =>
  h.meta ? Math.max(0, Math.min(100, (Number(h.avance) / Number(h.meta)) * 100)) : 0

export function mesesHasta(clave: string, hoy = hoyISO()): number {
  const [a, m] = clave.split('-').map(Number)
  const [ha, hm] = hoy.split('-').map(Number)
  return (a - ha) * 12 + (m - hm)
}

/**
 * Cómo quedaría mientras se rellena el alta. Es la misma cuenta que hace el back
 * al guardarla (HuchaServiceImpl.respuesta): si cambia allí, cambia aquí.
 */
export function vistaPrevia(n: Omit<NuevaHucha, 'cuentaId' | 'faltaEnElSaldo' | 'todaLaCuenta'>, hoy = hoyISO()): Vista {
  const falta = n.meta == null ? null : Math.max(0, redondear(n.meta - n.guardado))
  const quedan = n.fechaMeta ? mesesHasta(n.fechaMeta, hoy) : 0
  let haceFaltaMes: number | null = null
  let estado: EstadoHucha | null = null
  let mesesDeDiferencia: number | null = null
  if (falta === 0) estado = 'CONSEGUIDA'
  else if (falta != null && n.fechaMeta) {
    if (quedan <= 0) estado = 'FUERA_DE_PLAZO'
    else {
      // En céntimos, para que redondear hacia arriba no arrastre decimales.
      const centimos = Math.round(falta * 100)
      haceFaltaMes = Math.ceil(centimos / quedan) / 100
      if (n.aportacionMes) {
        const dif = Math.ceil(centimos / Math.round(n.aportacionMes * 100)) - quedan
        estado = dif < 0 ? 'ADELANTADA' : dif === 0 ? 'EN_PLAZO' : 'EN_RIESGO'
        mesesDeDiferencia = Math.abs(dif) || null
      }
    }
  }
  return {
    nombre: n.nombre, imagen: n.imagen, meta: n.meta, fechaMeta: n.fechaMeta, aportacionMes: n.aportacionMes,
    avance: n.guardado, falta, haceFaltaMes, estado, mesesDeDiferencia,
  }
}

/** Lo escrito en un campo de importe: null si está vacío, NaN si no vale. */
export function importeDe(v: string): number | null {
  if (v.trim() === '') return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? redondear(n) : NaN
}

export const claveApunte = (a: Pick<ApunteHucha, 'movimientoId' | 'transaccionId'>) =>
  a.movimientoId != null ? `m${a.movimientoId}` : `t${a.transaccionId}`

export function tituloApunte(a: ApunteHucha): string {
  const entra = Number(a.importe) > 0
  if (a.transaccionId != null) return a.descripcion || a.categoria || 'Transferencia'
  if (a.otraHucha) return entra ? `Desde ${a.otraHucha}` : `A ${a.otraHucha}`
  if (a.descripcion) return a.descripcion
  if (a.origen === 'INICIAL') return 'Lo que ya tenías guardado'
  if (a.origen === 'ARCHIVO') return entra ? 'Ajuste al archivarla' : 'Devuelto a lo libre al archivarla'
  return entra ? 'Desde lo libre' : 'A lo libre'
}

export function detalleApunte(a: ApunteHucha): string {
  if (a.transaccionId != null) return a.categoria ?? 'Transferencia'
  return Number(a.importe) > 0 ? 'Aportación' : 'Retirada'
}

export const conSigno = (n: number) => `${n > 0 ? '+' : ''}${formatEur(n)}`

const finDeMes = (a: number, m: number) => hoyISO(new Date(a, m + 1, 0))

export interface Historia {
  fechas: string[]
  avance: (number | null)[]
  /** Si se aparta cada mes lo previsto, hasta llegar a la meta. */
  previsto: (number | null)[]
}

/** Un punto por mes: el pasado sale de la actividad y el futuro, de lo que se piensa apartar. */
export function historia(h: Hucha, saldoInicial: number, apuntes: ApunteHucha[], hoy = hoyISO()): Historia {
  // Si gastar no baja el avance, los gastos no cuentan para la línea.
  const cuentan = apuntes.filter((a) => a.fecha <= hoy && (h.todaLaCuenta || h.bajaAlGastar || a.transaccionId == null))
  const [ha, hm] = hoy.split('-').map(Number)
  const primera = cuentan.reduce((min, a) => (a.fecha < min ? a.fecha : min), hoy)
  const [pa, pm] = primera.split('-').map(Number)
  const pasados = (ha - pa) * 12 + (hm - pm)
  const avance: (number | null)[] = []
  const fechas: string[] = []
  for (let i = pasados + 1; i > 0; i--) {
    const fecha = finDeMes(ha, hm - 1 - i)
    fechas.push(fecha)
    avance.push(redondear(saldoInicial + cuentan.reduce((t, a) => (a.fecha <= fecha ? t + Number(a.importe) : t), 0)))
  }
  fechas.push(hoy)
  avance.push(Number(h.avance))
  const previsto: (number | null)[] = avance.map(() => null)

  const falta = Number(h.falta ?? 0)
  const mes = Number(h.aportacionMes ?? 0)
  if (!h.archivadaEl && falta > 0) {
    const porAportar = mes > 0 ? Math.ceil(falta / mes) : 0
    const hastaFecha = h.fechaMeta ? Math.max(0, mesesHasta(h.fechaMeta, hoy)) : 0
    // Más allá de cinco años, el pasado no se vería.
    const futuros = Math.min(60, Math.max(porAportar, hastaFecha))
    if (mes > 0) previsto[previsto.length - 1] = Number(h.avance)
    for (let i = 1; i <= futuros; i++) {
      fechas.push(finDeMes(ha, hm - 1 + i))
      avance.push(null)
      previsto.push(mes > 0 && i <= porAportar ? Math.min(Number(h.meta), redondear(Number(h.avance) + mes * i)) : null)
    }
  }
  return { fechas, avance, previsto }
}

/** Lo que ha entrado menos lo que ha salido en cada uno de los últimos meses. */
export function porMeses(h: Hucha, apuntes: ApunteHucha[], cuantos = 12, hoy = hoyISO()): { mes: string; importe: number }[] {
  const [a, m] = hoy.split('-').map(Number)
  return Array.from({ length: cuantos }, (_, i) => {
    const mes = finDeMes(a, m - cuantos + i).slice(0, 7)
    const suyos = apuntes.filter((x) =>
      x.fecha.startsWith(mes) && (h.todaLaCuenta || x.origen === 'ASIGNADO' || x.origen === 'IMPORTADO'))
    return { mes, importe: redondear(suyos.reduce((t, x) => t + Number(x.importe), 0)) }
  })
}
