/** Una hucha reconocida por su nombre. `segura`: sale ya elegida. Si no, solo se ofrece. */
export type Reconocida = { huchaId: number; segura: boolean; doble?: boolean }

type Hucha = { id: number; nombre: string }
type Linea = { linea: number; fecha: string; importe: number; descripcion: string | null; posibleRepetido: boolean }

/** Palabras con las que un banco puede contar un traspaso a una hucha. No se sabe cuáles usa cada uno. */
const DE_TRASPASO = new Set(
  ('hucha huchas pocket pockets vault bolsillo espacio meta objetivo transferencia transferido traspaso transfer transferred ' +
    'movimiento movido aportacion ingreso retirada deposito deposit withdrawal ahorro to from a desde hacia').split(' '),
)
/** Relleno: por sí solas no indican un traspaso. */
const RELLENO = new Set('al de del la el los las en the my mi tu interno interna eur euro euros'.split(' '))

const palabras = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** La descripción sin el nombre de la hucha, o null si no lo lleva entero. */
function resto(descripcion: string[], nombre: string[]): string[] | null {
  for (let i = 0; nombre.length > 0 && i + nombre.length <= descripcion.length; i++)
    if (nombre.every((p, j) => descripcion[i + j] === p)) return [...descripcion.slice(0, i), ...descripcion.slice(i + nombre.length)]
  return null
}

/** «Al Pocket EUR Japón (Viajes)» → «Japón (Viajes)». Con ese principio no puede ser un gasto. */
const A_HUCHA = /^\s*(?:al|del|de|desde|to|from|a la|de la|desde la|desde el)\s+(?:pocket|hucha)\s+(?:eur\s+)?(.+?)(?:\s+(?:from|desde|de)\s+eur)?\s*$/i

/** Qué hucha es la del nombre que da el banco: la que se llama igual, con o sin lo que va entre paréntesis. */
function porTitulo(titulo: string, huchas: Hucha[]): Omit<Reconocida, 'doble'> | null {
  const sinParentesis = (t: string) => palabras(t.replace(/\([^)]*\)/g, ' ')).join(' ')
  const iguales = [
    huchas.filter((h) => palabras(h.nombre).join(' ') === palabras(titulo).join(' ')),
    huchas.filter((h) => sinParentesis(h.nombre) !== '' && sinParentesis(h.nombre) === sinParentesis(titulo)),
  ].find((l) => l.length > 0)
  if (iguales) return iguales.length === 1 ? { huchaId: iguales[0].id, segura: true } : null
  // Se parece a una sola: se ofrece («Japón» y «Viaje a Japón»).
  const suyas = palabras(titulo).filter((p) => p.length > 2 && !RELLENO.has(p) && !DE_TRASPASO.has(p))
  const parecidas = huchas.filter((h) => palabras(h.nombre).some((p) => suyas.includes(p)))
  return parecidas.length === 1 ? { huchaId: parecidas[0].id, segura: false } : null
}

/** Sin ese principio, hace falta que solo sobren palabras de traspaso: «Viaje Barceló» o «Viaje» pueden ser un gasto. */
function porTexto(descripcion: string, huchas: Hucha[]): Omit<Reconocida, 'doble'> | null {
  const texto = palabras(descripcion)
  const [mejor, otra] = huchas
    .flatMap((h) => {
      const nombre = palabras(h.nombre)
      const r = resto(texto, nombre)
      return r ? [{ id: h.id, largo: nombre.length, resto: r }] : []
    })
    // Primero los nombres largos: «Viaje a Japón» antes que «Viaje».
    .sort((a, b) => b.largo - a.largo)
  // Dos con el mismo peso en la misma línea: no se sabe cuál.
  if (!mejor || otra?.largo === mejor.largo) return null
  const segura =
    mejor.resto.some((p) => DE_TRASPASO.has(p)) && mejor.resto.every((p) => DE_TRASPASO.has(p) || RELLENO.has(p))
  return { huchaId: mejor.id, segura }
}

/**
 * Qué líneas de un CSV parecen de una hucha, por número de línea. Las seguras salen elegidas; las
 * demás se ofrecen. No son seguras las posibles repetidas ni las dos mitades del mismo traspaso.
 */
export function reconocerHuchas(lineas: Linea[], huchas: Hucha[]): Record<number, Reconocida> {
  const vistas: { l: Linea; r: Reconocida }[] = []
  for (const l of lineas) {
    const texto = l.descripcion ?? ''
    const titulo = A_HUCHA.exec(texto)?.[1]
    const r = titulo ? porTitulo(titulo, huchas) : porTexto(texto, huchas)
    if (r) vistas.push({ l, r: { ...r, segura: r.segura && !l.posibleRepetido } })
  }
  const centimos = (n: number) => Math.round(Number(n) * 100)
  return Object.fromEntries(
    vistas.map(({ l, r }) => {
      const doble = vistas.some(
        (o) => o.r.huchaId === r.huchaId && o.l.fecha === l.fecha && centimos(o.l.importe) === -centimos(l.importe),
      )
      return [l.linea, doble ? { ...r, segura: false, doble } : r]
    }),
  )
}
