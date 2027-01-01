import { useState } from 'react'
import { Menu } from '@/components/inversiones/Desplegable'
import { useIngresosResumen } from '@/hooks/useFinance'
import { mesDe } from '@/lib/gastos'
import type { OrigenIngreso } from '@/types/api'
import { Pie, Tarta } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'

// Colores en hex (no var CSS): Chart.js pinta sobre canvas y no resuelve variables.
const FAMILIAS: { key: OrigenIngreso | null; nombre: string; color: string }[] = [
  { key: 'ACTIVO', nombre: 'Activo', color: '#1d9e75' },
  { key: 'PASIVO', nombre: 'Pasivo', color: '#2f81f7' },
  { key: 'INVERSION', nombre: 'Inversión', color: '#8b7ec8' },
  { key: null, nombre: 'Sin clasificar', color: '#6e7681' },
]

type Periodo = 'mes' | 'anio' | 'todo'
const PERIODOS: { value: Periodo; label: string }[] = [
  { value: 'mes', label: 'Este mes' },
  { value: 'anio', label: 'Este año' },
  { value: 'todo', label: 'Desde el principio' },
]

export default function IngresosFamiliaWidget() {
  const [periodo, setPeriodo] = useState<Periodo>('todo')
  const hoy = mesDe(new Date())
  const { data, isLoading, isError } = useIngresosResumen(
    periodo === 'mes' ? hoy : periodo === 'anio' ? { anio: hoy.anio } : undefined,
  )
  const partes = FAMILIAS.map(({ key, ...f }) => ({
    ...f,
    valor: Number(data?.familias.find((x) => (x.familia ?? null) === key)?.total ?? 0),
    a: '/ingresos',
  })).filter((p) => p.valor > 0)

  return (
    <WidgetFrame controles={<Menu opciones={PERIODOS} valor={periodo} onChange={setPeriodo} ariaLabel="Periodo" />}>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : partes.length === 0 ? (
        <WidgetEmpty message={periodo === 'todo' ? 'Sin ingresos registrados.' : `Sin ingresos ${periodo === 'mes' ? 'este mes' : 'este año'}.`} />
      ) : (
        <>
          <Tarta partes={partes} total={Number(data?.total ?? 0)} debajo="en total" />
          <Pie enlace={{ a: '/ingresos', texto: 'Ver ingresos' }} />
        </>
      )}
    </WidgetFrame>
  )
}
