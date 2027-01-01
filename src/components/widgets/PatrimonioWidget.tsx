import { useDistribucionPatrimonio } from '@/hooks/useFinance'
import { Tarta } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'

/** Las cuentas, del mismo color que en la evolución; las inversiones, el resto. */
const CUENTAS = 'Cuentas'
const COLOR_CUENTAS = '#c07f12'
const COLORES = ['#1d9e75', '#d4537e', '#8b7ec8', '#d85a30', '#2f81f7', '#6e7681']

export default function PatrimonioWidget() {
  const { data, isLoading, isError } = useDistribucionPatrimonio()
  const items = (data ?? []).filter((d) => Number(d.importe || 0) > 0)
  const deInversion = items.filter((d) => d.concepto !== CUENTAS)

  return (
    <WidgetFrame>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : items.length === 0 ? (
        <WidgetEmpty enlace={{ a: '/cuentas', texto: 'Añadir una cuenta' }} />
      ) : (
        <Tarta
          debajo="en total"
          total={items.reduce((a, d) => a + Number(d.importe), 0)}
          partes={items.map((d) => ({
            nombre: d.concepto,
            valor: Number(d.importe),
            color: d.concepto === CUENTAS ? COLOR_CUENTAS : COLORES[deInversion.indexOf(d) % COLORES.length],
            a: d.concepto === CUENTAS ? '/cuentas' : '/inversiones',
          }))}
        />
      )}
    </WidgetFrame>
  )
}
