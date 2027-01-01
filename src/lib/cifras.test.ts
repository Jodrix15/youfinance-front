import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { colorCifra } from './cifras'

const SRC = join(process.cwd(), 'src')
// La portada tiene sus propios colores: es publicidad, no datos.
const ficheros = (readdirSync(SRC, { recursive: true }) as string[])
  .map((ruta) => ruta.replace(/\\/g, '/'))
  .filter((ruta) => /\.(tsx?|css)$/.test(ruta) && !/\.test\.|ortada|^lib\/cifras/.test(ruta))
  .map((ruta) => [ruta, readFileSync(join(SRC, ruta), 'utf8')] as const)

describe('colorCifra', () => {
  it.each([
    ['signo', 5, '--sube'], ['signo', -5, '--baja'],
    ['ingreso', 5, '--sube'], ['gasto', 5, '--baja'], ['gasto', -5, '--baja'],
    ['deuda', 5, '--baja'], ['pagado', 5, '--sube'],
    ['subida', 5, '--baja'], ['subida', -5, '--sube'],
    ['saldo', -5, '--baja'], ['prevision', 5, '--prevision'], ['prevision', 0, '--prevision'],
  ] as const)('%s con %i: %s', (tipo, valor, color) => expect(colorCifra(tipo, valor)).toBe(`var(${color})`))

  it('a cero, sin dato o con un saldo normal, sin color', () => {
    for (const tipo of ['signo', 'ingreso', 'gasto', 'deuda', 'pagado', 'subida', 'saldo'] as const) {
      expect(colorCifra(tipo, 0)).toBeUndefined()
      expect(colorCifra(tipo, null)).toBeUndefined()
    }
    expect(colorCifra('saldo', 5)).toBeUndefined()
  })
})

/**
 * Qué cifras con color tiene cada fichero. Si este test falla es que una pantalla ha perdido,
 * ganado o cambiado el color de una cifra: no toques la lista sin que lo haya pedido el usuario.
 */
const CIFRAS: Record<string, string> = {
  'components/deudas/Debo.tsx': 'deuda pagado',
  'components/deudas/GraficoDeudas.tsx': 'deuda deuda deuda subida',
  'components/deudas/PanelDeuda.tsx': 'deuda subida',
  'components/deudas/TablaDeudas.tsx': 'deuda deuda deuda',
  'components/importar/LineasArchivo.tsx': 'signo',
  'components/inversiones/Graficos.tsx': 'signo signo signo',
  'components/inversiones/PanelInversiones.tsx': 'signo signo signo',
  'components/inversiones/Rendimiento.tsx': 'signo signo signo signo',
  'components/inversiones/Variacion.tsx': 'signo',
  'components/movimientos/CabeceraDia.tsx': 'signo',
  'components/patrimonio/CambioTexto.tsx': 'signo subida',
  'components/patrimonio/Resumen.tsx': 'deuda deuda saldo signo',
  'components/recurrentes/CuotasDeudas.tsx': 'deuda deuda',
  'components/recurrentes/DetallePago.tsx': 'subida',
  'components/recurrentes/ImporteMesModal.tsx': 'subida',
  'components/recurrentes/NuevoPrecioModal.tsx': 'subida',
  'components/widgets/CuentasWidget.tsx': 'saldo',
  'components/widgets/DeudasWidget.tsx': 'deuda deuda',
  'components/widgets/FlujoCajaWidget.tsx': 'gasto ingreso signo signo',
  'components/widgets/GastosCategoriaWidget.tsx': 'subida',
  'components/widgets/InversionesWidget.tsx': 'signo signo',
  'components/widgets/MetricsWidget.tsx': 'deuda prevision signo signo signo',
  'components/widgets/PatrimonioEvolucionWidget.tsx': 'signo',
  'components/widgets/PresupuestoWidget.tsx': 'signo',
  'components/widgets/RecurrentesWidget.tsx': 'gasto gasto',
  'components/widgets/RitmoGastoWidget.tsx': 'subida',
  'components/widgets/UltimosMovimientosWidget.tsx': 'signo',
  'components/widgets/piezas.tsx': '? signo subida subida',
  'pages/CuentaFicha.tsx': 'deuda pagado saldo signo signo subida',
  'pages/Cuentas.tsx': 'deuda deuda saldo saldo signo',
  'pages/HuchaFicha.tsx': 'saldo',
  'pages/ImportarMovimientos.tsx': 'saldo',
  'pages/Ingresos.tsx': 'ingreso',
  'pages/Inversiones.tsx': 'signo signo',
  'pages/Movimientos.tsx': 'gasto ingreso signo',
  'pages/Presupuestos.tsx': 'gasto signo',
}

it('cada pantalla conserva el color de sus cifras', () => {
  const hay: Record<string, string> = {}
  for (const [ruta, texto] of ficheros) {
    const usos = [
      ...[...texto.matchAll(/colorCifra\(([^,]+),/g)].flatMap((m) => m[1].match(/'[a-z]+'/g) ?? ['?']),
      ...[...texto.matchAll(/<Cifra [^\n]*tipo=("\w+")/g)].map((m) => m[1]),
    ].map((x) => x.replace(/['"]/g, ''))
    if (usos.length) hay[ruta] = usos.sort().join(' ')
  }
  expect(hay).toEqual(CIFRAS)
})

it('nadie pone por su cuenta el color de una cifra', () => {
  const sueltos = ficheros.filter(([ruta, texto]) => {
    if (ruta === 'styles/tokens.css') return false
    if (ruta.endsWith('.css')) return /^\.(sube|baja)\b/m.test(texto)
    return /var\(--(sube|baja|prevision)\)|(\?|undefined :) 'var\(--(up|down)\)'|color(=|: )["']var\(--up\)/.test(
      texto.replace(/^.*(background|INCIDENCIA|RESUELTA|ACTIVO|iconTheme).*$/gm, ''),
    )
  })
  expect(sueltos.map(([ruta]) => ruta)).toEqual([])
})
