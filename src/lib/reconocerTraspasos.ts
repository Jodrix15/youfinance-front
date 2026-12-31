import type { MovimientoLeido } from './importarCsv'

/**
 * Lo que se sabe de una línea por su descripción. `segura`: sale ya elegida; si no, solo se ofrece.
 * Con `titulo` el banco dice que es un traspaso de una hucha, exista aquí o no: nunca es un gasto ni un ingreso.
 */
export interface Reconocida {
  titulo?: string
  /** Sale de una hucha y el banco no dice de cuál: la elige el usuario. Tampoco es nunca un gasto. */
  sinNombre?: boolean
  /** Puede ser lo que entra en la cuenta por una de esas retiradas. */
  otraMitad?: boolean
  /** Solo con `titulo` o `sinNombre`: el dinero entra en la hucha. Lo dice el texto, no el signo del archivo. */
  entra?: boolean
  destino?: `huc:${number}` | `cta:${number}`
  segura: boolean
  /** Encajan varias huchas. */
  ambigua?: boolean
  /** El mismo traspaso sale dos veces y no se sabe cuál sobra. */
  doble?: boolean
}
interface ConNombre {
  id: number
  nombre: string
}

/** Palabras con las que un banco puede contar un traspaso. No se sabe cuáles usa cada uno. */
const DE_TRASPASO = new Set(
  ('hucha huchas pocket pockets vault bolsillo espacio meta objetivo transferencia transferido traspaso transfer transferred ' +
    'movimiento movido aportacion ingreso retirada recarga deposito deposit withdrawal ahorro to from a desde hacia').split(' '),
)
/** Las que no aparecen en un gasto normal, a diferencia de «a» o «desde». */
const CLARAS = new Set('transferencia transferido traspaso transfer transferred recarga'.split(' '))
const RELLENO = new Set('al de del la el los las en the my mi tu cuenta interno interna eur euro euros'.split(' '))

const palabras = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const clave = (t: string) => palabras(t).join(' ')

/** «Al Pocket EUR Japón (Viajes) desde EUR» → entra en «Japón (Viajes)». */
const DE_HUCHA =
  /^\s*(al|a la|to|del|de la|de|from|desde|desde el|desde la)\s+(?:pocket|hucha)\s+(?:eur\s+)?(.+?)(?:\s+(?:from|desde|de|a|al|to)\s+eur)?\s*$/i
const RETIRADA = /^\s*(retirada|retiro|withdrawal)\s+(del?|de la|from)\s+(pocket|hucha)\s*$/i
function tituloDe(descripcion: string) {
  const m = DE_HUCHA.exec(descripcion)
  return m && { entra: /^(al|a la|to)$/i.test(m[1]), titulo: m[2] }
}

/** La descripción sin el nombre, o null si no lo lleva entero. */
function resto(descripcion: string[], nombre: string[]): string[] | null {
  for (let i = 0; nombre.length > 0 && i + nombre.length <= descripcion.length; i++)
    if (nombre.every((p, j) => descripcion[i + j] === p)) return [...descripcion.slice(0, i), ...descripcion.slice(i + nombre.length)]
  return null
}

/** La hucha que se llama como dice el banco, con o sin lo que va entre paréntesis. */
function porTitulo(titulo: string, huchas: ConNombre[]): Reconocida {
  const sinParentesis = (t: string) => clave(t.replace(/\([^)]*\)/g, ' '))
  const iguales = [
    huchas.filter((h) => clave(h.nombre) === clave(titulo)),
    huchas.filter((h) => sinParentesis(h.nombre) !== '' && sinParentesis(h.nombre) === sinParentesis(titulo)),
  ].find((l) => l.length > 0)
  if (iguales) return iguales.length === 1 ? { destino: `huc:${iguales[0].id}`, segura: true } : { segura: false, ambigua: true }
  // Se parece a una sola: se ofrece («Japón» y «Viaje a Japón»).
  const suyas = palabras(titulo).filter((p) => p.length > 2 && !RELLENO.has(p) && !DE_TRASPASO.has(p))
  const parecidas = huchas.filter((h) => palabras(h.nombre).some((p) => suyas.includes(p)))
  return parecidas.length === 1 ? { destino: `huc:${parecidas[0].id}`, segura: false } : { segura: false }
}

/** Seguro solo si, quitando el nombre, quedan palabras de traspaso: «Viaje Barceló» o «Viaje» pueden ser un gasto. */
function porTexto(texto: string[], candidatas: ConNombre[]) {
  const [mejor, otra] = candidatas
    .flatMap((c) => {
      const nombre = palabras(c.nombre)
      const r = resto(texto, nombre)
      return r ? [{ id: c.id, largo: nombre.length, resto: r }] : []
    })
    // Primero los nombres largos: «Viaje a Japón» antes que «Viaje».
    .sort((a, b) => b.largo - a.largo)
  if (!mejor || otra?.largo === mejor.largo) return null
  return {
    ...mejor,
    segura: mejor.resto.some((p) => DE_TRASPASO.has(p)) && mejor.resto.every((p) => DE_TRASPASO.has(p) || RELLENO.has(p)),
  }
}

function reconocer(descripcion: string, huchas: ConNombre[], cuentas: ConNombre[]): Reconocida | null {
  const deHucha = tituloDe(descripcion)
  if (deHucha) return { ...porTitulo(deHucha.titulo, huchas), ...deHucha }
  const texto = palabras(descripcion)
  const hucha = porTexto(texto, huchas)
  if (hucha) return { destino: `huc:${hucha.id}`, segura: hucha.segura }
  const cuenta = porTexto(texto, cuentas)
  // «Cajero BBVA» no es un traspaso a la cuenta BBVA.
  if (cuenta?.resto.some((p) => CLARAS.has(p))) return { destino: `cta:${cuenta.id}`, segura: cuenta.segura }
  return null
}

/** El banco dice que es de una hucha: no puede ser media transferencia entre cuentas. */
export const esTextoDeHucha = (descripcion: string | null) =>
  tituloDe(descripcion ?? '') != null || RETIRADA.test(descripcion ?? '')

/** Para recordar una descripción: igual que en el backend, sin acentos, mayúsculas ni espacios de más. */
export const claveDeTexto = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

const centimos = (n: number) => Math.round(Number(n) * 100)
const opuestas = (a: MovimientoLeido, b: MovimientoLeido) =>
  a !== b && a.fecha === b.fecha && centimos(a.importe) === -centimos(b.importe)

/**
 * Prepara las líneas de un CSV. Si el archivo trae las dos mitades de un traspaso a una hucha
 * (sale de la cuenta, entra en la hucha), se queda la de la hucha y la otra va a `apartadas`.
 */
export function prepararLineas(leidas: MovimientoLeido[], huchas: ConNombre[], cuentas: ConNombre[]) {
  const reconocidas: Record<number, Reconocida> = {}
  for (const l of leidas) {
    const r = reconocer(l.descripcion ?? '', huchas, cuentas)
    if (!r?.titulo && l.importe < 0 && (l.deHucha || RETIRADA.test(l.descripcion ?? '')))
      // Con una sola hucha se ofrece esa; con varias, no se adivina.
      reconocidas[l.linea] = { sinNombre: true, entra: false, segura: false, destino: huchas.length === 1 ? `huc:${huchas[0].id}` : undefined }
    else if (r) reconocidas[l.linea] = r
  }
  const conTitulo = (l: MovimientoLeido) => reconocidas[l.linea]?.titulo
  const apartadas = new Set<MovimientoLeido>()
  const repetidas = new Set<MovimientoLeido>()
  for (const l of leidas) {
    if (!reconocidas[l.linea]?.sinNombre) continue
    const mitades = leidas.filter((o) => opuestas(l, o) && !o.deHucha && !apartadas.has(o))
    const conNombre = mitades.find((o) => conTitulo(o) && reconocidas[o.linea].entra === false)
    if (conNombre) {
      // La línea de la cuenta sí dice de qué hucha sale.
      reconocidas[l.linea] = reconocidas[conNombre.linea]
      apartadas.add(conNombre)
      if (conNombre.posibleRepetido) repetidas.add(l)
    } else
      for (const o of mitades) if (!conTitulo(o)) reconocidas[o.linea] = { ...(reconocidas[o.linea] ?? { segura: false }), otraMitad: true }
  }
  for (const l of leidas) {
    const r = reconocidas[l.linea]
    if (r?.titulo && l.importe > 0 === r.entra) {
      const mitad = leidas.find(
        (o) =>
          opuestas(l, o) && !apartadas.has(o) && reconocidas[o.linea]?.entra === r.entra &&
          clave(conTitulo(o) ?? '') === clave(r.titulo!),
      )
      if (!mitad) continue
      apartadas.add(mitad)
      if (mitad.posibleRepetido) repetidas.add(l)
    } else if (r?.destino?.startsWith('huc:') && !r.titulo && leidas.some((o) => opuestas(l, o) && reconocidas[o.linea]?.destino === r.destino)) {
      r.doble = true
    }
  }
  return {
    movimientos: leidas.filter((l) => !apartadas.has(l)).map((l) => (repetidas.has(l) ? { ...l, posibleRepetido: true } : l)),
    apartadas: leidas.filter((l) => apartadas.has(l)),
    reconocidas,
  }
}
