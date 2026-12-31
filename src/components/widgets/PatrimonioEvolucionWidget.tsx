import { useState } from 'react'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { Tabs } from '@/components/ui/Tabs'
import { usePatrimonioEvolucion } from '@/hooks/useFinance'
import type { RangoPatrimonio } from '@/types/api'
import { WidgetError, WidgetLoading } from './WidgetState'

const RANGOS: { value: RangoPatrimonio; label: string }[] = [
  { value: 'ANIO', label: 'Este año' },
  { value: 'A1', label: '1 año' },
  { value: 'TODO', label: 'Todo' },
]

/** La misma serie que la página de Cuentas. Los días sin dato quedan en blanco, no a cero. */
export default function PatrimonioEvolucionWidget() {
  const [rango, setRango] = useState<RangoPatrimonio>('A1')
  const { data, isLoading, isError } = usePatrimonioEvolucion(rango)

  if (isLoading) return <WidgetLoading />
  if (isError || !data) return <WidgetError />

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: 8, flexShrink: 0 }}>
        <Tabs options={RANGOS} value={rango} onChange={setRango} />
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <GraficoEvolucion
          fechas={data.fechas}
          series={[
            { nombre: 'Patrimonio', valores: data.total, color: '#2f81f7', area: true },
            { nombre: 'Inversiones', valores: data.inversiones, color: '#1d9e75' },
            { nombre: 'Dinero en cuentas', valores: data.cuentas, color: '#c07f12' },
          ]}
        />
      </div>
    </div>
  )
}
