import type { LecturaCsv, MovimientoLeido, Pareja } from './importarCsv'
import { claveDeTexto, esTextoDeHucha, prepararLineas, type Reconocida } from './reconocerTraspasos'

/** Lo elegido en Categoría: '' = no importar, 'cat:ID' = categoría, 'cta:ID' = transferencia, 'huc:ID' = hucha. */
export type Destino = string
export const idDe = (d: Destino) => Number(d.slice(4))

/** Hucha que se creará al importar. Lleva id negativo para no confundirse con una que ya existe. */
export interface Prevista {
  id: number
  nombre: string
  guardado: number
}

export interface Archivo {
  id: number
  file: File
  cuentaId: number | null
  /** Lo anterior a este día no se importa. */
  desde: string
  lectura: LecturaCsv | null
  leyendo: boolean
  error: string
  /** Van con el archivo: si cambia de cuenta, se crearán en la nueva. */
  previstas: Prevista[]
}

interface ConNombre {
  id: number
  nombre: string
}
export interface CuentaDeImportar extends ConNombre {
  saldo: number
  inversion: boolean
  /** Null: en esta cuenta no se pueden crear huchas. */
  huchas: { existentes: ConNombre[]; libre: number; enHuchas: number } | null
}

export interface Linea {
  /** Única entre todos los archivos. */
  clave: string
  m: MovimientoLeido
  r?: Reconocida
}
/** Un archivo ya leído, visto desde su cuenta. */
export interface Vista {
  archivo: Archivo
  cuenta: CuentaDeImportar
  otras: ConNombre[]
  huchas: ConNombre[]
  previstas: Prevista[]
  lineas: Linea[]
  /** La otra mitad de un traspaso a una hucha. */
  fuera: MovimientoLeido[]
}

export const esDeHucha = (l: Linea) => l.r?.titulo != null || !!l.r?.sinNombre
/** Lo que se ve: en un traspaso a una hucha, + es que entra en ella. */
export const importeVisto = (l: Linea) =>
  l.r?.entra == null ? Number(l.m.importe) : Math.abs(Number(l.m.importe)) * (l.r.entra ? 1 : -1)
/** Lo que se guarda: visto desde la cuenta, lo que entra en una hucha resta. */
export const importeReal = (l: Linea) => (esDeHucha(l) ? -importeVisto(l) : Number(l.m.importe))

/** Las huchas que crearán los archivos de una cuenta, sin repetir ni pisar las que ya tiene. */
export function previstasDe(cuenta: CuentaDeImportar, archivos: Archivo[]): Prevista[] {
  if (!cuenta.huchas) return []
  const vistas = new Set(cuenta.huchas.existentes.map((h) => claveDeTexto(h.nombre)))
  return archivos
    .filter((a) => a.cuentaId === cuenta.id)
    .flatMap((a) => a.previstas)
    .filter((p) => !vistas.has(claveDeTexto(p.nombre)) && vistas.add(claveDeTexto(p.nombre)))
}

/** Dos archivos de la misma cuenta pueden compartir días: lo que ya sale en uno anterior es repetido en este. */
function marcarSolapadas(archivo: Archivo, anteriores: Archivo[]): MovimientoLeido[] {
  const igual = (m: MovimientoLeido) => `${m.fecha}|${Number(m.importe)}|${m.descripcion}`
  const quedan = new Map<string, number>()
  for (const a of anteriores) {
    const suyas = new Map<string, number>()
    for (const m of a.lectura?.movimientos ?? []) suyas.set(igual(m), (suyas.get(igual(m)) ?? 0) + 1)
    suyas.forEach((n, k) => quedan.set(k, Math.max(n, quedan.get(k) ?? 0)))
  }
  return archivo.lectura!.movimientos.map((m) => {
    const n = quedan.get(igual(m)) ?? 0
    if (n === 0) return m
    quedan.set(igual(m), n - 1)
    return { ...m, posibleRepetido: true }
  })
}

export function crearVistas(archivos: Archivo[], cuentas: CuentaDeImportar[]): Vista[] {
  return archivos.flatMap((archivo, i) => {
    const cuenta = cuentas.find((c) => c.id === archivo.cuentaId)
    if (!cuenta || !archivo.lectura) return []
    const otras = cuentas.filter((c) => c.id !== cuenta.id)
    const previstas = previstasDe(cuenta, archivos)
    const huchas = [...(cuenta.huchas?.existentes ?? []), ...previstas]
    const leidas = marcarSolapadas(archivo, archivos.slice(0, i).filter((a) => a.cuentaId === cuenta.id))
    const { movimientos, apartadas, reconocidas } = prepararLineas(leidas, huchas, otras)
    const enFecha = (m: MovimientoLeido) => !archivo.desde || m.fecha >= archivo.desde
    return {
      archivo, cuenta, otras, huchas, previstas,
      lineas: movimientos.filter(enFecha).map((m) => ({ clave: `${archivo.id}:${m.linea}`, m, r: reconocidas[m.linea] })),
      fuera: apartadas.filter(enFecha),
    }
  })
}

/** Huchas que nombra el archivo y ni existen ni se van a crear. */
export function huchasQueFaltan(v: Vista): { nombre: string; parecida?: string }[] {
  const faltan = new Map<string, { nombre: string; parecida?: string }>()
  if (v.cuenta.huchas)
    for (const { r } of v.lineas)
      if (r?.titulo && !r.segura && !r.ambigua && !faltan.has(claveDeTexto(r.titulo)))
        faltan.set(claveDeTexto(r.titulo), { nombre: r.titulo, parecida: v.huchas.find((h) => `huc:${h.id}` === r.destino)?.nombre })
  return [...faltan.values()]
}

// ── Transferencias entre los archivos ────────────────────────────────────────

const DIAS_MARGEN = 3
const DIA = 86_400_000

export interface Entre {
  clave: string
  sale: { v: Vista; l: Linea }
  entra: { v: Vista; l: Linea }
  /** El texto nombra la otra cuenta, o el usuario pidió recordarlo: no hace falta confirmarla. */
  segura: boolean
}

/**
 * La misma transferencia vista en los archivos de dos cuentas: mismo importe, signo contrario y pocos días.
 * Cada línea va como mucho en una; primero las de fecha más cercana. `noSon`: las que ha descartado el usuario.
 */
export function transferenciasEntre(vistas: Vista[], noSon: ReadonlySet<string>): Entre[] {
  const cuentaDicha = (l: Linea) => (l.r?.segura && l.r.destino?.startsWith('cta:') ? idDe(l.r.destino) : undefined)
  const candidatas = vistas.flatMap((v) =>
    v.lineas
      .filter((l) => !l.m.posibleRepetido && !l.m.deHucha && !esDeHucha(l) && !l.r?.otraMitad &&
        !(l.r?.segura && l.r.destino?.startsWith('huc:')))
      .map((l) => ({ v, l })),
  )
  const porImporte = new Map<number, typeof candidatas>()
  for (const c of candidatas)
    if (c.l.m.importe > 0) {
      const k = Math.round(Number(c.l.m.importe) * 100)
      porImporte.set(k, [...(porImporte.get(k) ?? []), c])
    }
  const posibles = candidatas
    .filter((c) => c.l.m.importe < 0)
    .flatMap((sale) =>
      (porImporte.get(Math.round(-Number(sale.l.m.importe) * 100)) ?? []).flatMap((entra) => {
        const dias = Math.abs(Date.parse(sale.l.m.fecha) - Date.parse(entra.l.m.fecha)) / DIA
        const [a, b] = [cuentaDicha(sale.l), cuentaDicha(entra.l)]
        const [cs, ce] = [sale.v.cuenta.id, entra.v.cuenta.id]
        const clave = `${sale.l.clave}>${entra.l.clave}`
        if (cs === ce || dias > DIAS_MARGEN || (a && a !== ce) || (b && b !== cs) || noSon.has(clave)) return []
        const segura = !!a || !!b || sale.l.m.recordada?.cuentaId === ce || entra.l.m.recordada?.cuentaId === cs
        return [{ clave, sale, entra, segura, dias }]
      }),
    )
    .sort((x, y) => Number(y.segura) - Number(x.segura) || x.dias - y.dias)
  const usadas = new Set<string>()
  return posibles
    .filter(({ sale, entra }) => {
      if (usadas.has(sale.l.clave) || usadas.has(entra.l.clave)) return false
      usadas.add(sale.l.clave).add(entra.l.clave)
      return true
    })
    .map(({ clave, sale, entra, segura }) => ({ clave, sale, entra, segura }))
    .sort((x, y) => x.sale.l.m.fecha.localeCompare(y.sale.l.m.fecha))
}

// ── Lo elegido en cada línea ─────────────────────────────────────────────────

export interface Elecciones {
  /** Lo que ha elegido el usuario, por línea. Manda sobre lo reconocido, también si es ''. */
  elegidos: Record<string, Destino>
  /** Movimientos ya apuntados en otra cuenta que ha confirmado como la otra mitad. */
  emparejadas: Record<string, Pareja>
  /** Textos con «Recordar» marcado, por `claveRecordar`, y su cuenta. */
  recordar: Record<string, number>
}
export const claveRecordar = (v: Vista, l: Linea) => `${v.cuenta.id}|${claveDeTexto(l.m.descripcion ?? '')}`

/** Gastos o ingresos ya apuntados en otra cuenta que se pueden proponer para esta línea. */
export function apuntadasDe(v: Vista, l: Linea, { emparejadas }: Elecciones): Pareja[] {
  if (l.m.posibleRepetido || l.m.deHucha || esDeHucha(l) || (l.r?.segura && l.r.destino?.startsWith('huc:'))) return []
  const usadas = new Set(Object.values(emparejadas).map((p) => p.movimientoId))
  return l.m.parejas.filter(
    (p) =>
      !usadas.has(p.movimientoId) && !esTextoDeHucha(p.descripcion) && v.otras.some((c) => c.id === p.cuentaId) &&
      (!l.r?.segura || l.r.destino === `cta:${p.cuentaId}`),
  )
}

export function destinoDe(v: Vista, l: Linea, e: Elecciones): Destino {
  const elegido = e.elegidos[l.clave]
  if (elegido != null) return elegido
  if (l.m.posibleRepetido || (esDeHucha(l) && !l.r?.segura) || l.r?.doble || l.r?.otraMitad) return ''
  // Ya está apuntado en la otra cuenta: ponerla sola la contaría dos veces.
  if (apuntadasDe(v, l, e).length > 0) return ''
  if (l.r?.segura && l.r.destino) return l.r.destino
  const recordada = e.recordar[claveRecordar(v, l)] ?? l.m.recordada?.cuentaId
  return v.otras.some((c) => c.id === recordada) ? `cta:${recordada}` : ''
}
