import type { Movimiento } from '@/types/api'

const CABECERA = ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Importe', 'Otra cuenta']

/**
 * Celda de texto. Si empieza por un carácter que las hojas de cálculo toman por
 * fórmula se antepone un apóstrofo, y si lleva separador, comillas o saltos de
 * línea se entrecomilla.
 */
export function texto(v: string | null | undefined): string {
  let t = v ?? ''
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

/**
 * Movimientos en CSV para Excel y similares en español: separador «;», coma
 * decimal y BOM para que se lean los acentos. El importe va con su signo.
 * `conCuenta` añade la cuenta de cada uno, para cuando salen de varias.
 */
export function movimientosACsv(movimientos: Movimiento[], conCuenta = false): string {
  const filas = movimientos.map((m) =>
    [
      m.fechaTransaccion ?? '',
      m.tipoMovimiento,
      texto(m.categoriaNombre),
      texto(m.descripcion),
      Number(m.importe).toFixed(2).replace('.', ','),
      texto(m.cuentaContrapartidaNombre),
      ...(conCuenta ? [texto(m.cuentaNombre)] : []),
    ].join(';'),
  )
  return '\uFEFF' + [[...CABECERA, ...(conCuenta ? ['Cuenta'] : [])].join(';'), ...filas].join('\r\n') + '\r\n'
}

/** Nombre de fichero sin acentos, espacios ni símbolos. */
export function nombreFichero(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
  return limpio || 'cuenta'
}

export function descargarCsv(contenido: string, fichero: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fichero
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
