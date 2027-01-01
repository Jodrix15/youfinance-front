import { useState } from 'react'
import { Menu } from '@/components/inversiones/Desplegable'
import GraficoEvolucion from '@/components/patrimonio/GraficoEvolucion'
import { RANGOS, cambio, fechaCorta } from '@/components/patrimonio/comun'
import { usePatrimonioEvolucion } from '@/hooks/useFinance'
import type { RangoPatrimonio } from '@/types/api'
import { Cifra, ConSigno, pctConSigno } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetError, WidgetLoading } from './WidgetState'
import s from './Widgets.module.css'

const SERIES = [
  { nombre: 'Patrimonio', de: 'total', color: '#2f81f7', area: true },
  { nombre: 'Inversiones', de: 'inversiones', color: '#1d9e75' },
  { nombre: 'Dinero en cuentas', de: 'cuentas', color: '#c07f12' },
] as const

/** La misma serie que la página de Cuentas. Los días sin dato quedan en blanco, no a cero. */
export default function PatrimonioEvolucionWidget() {
  const [rango, setRango] = useState<RangoPatrimonio>('A1')
  const { data, isLoading, isError } = usePatrimonioEvolucion(rango)
  const c = cambio(data, data?.total, '')
  const desde = data?.fechas[data.total.findIndex((v) => v != null)]

  return (
    <WidgetFrame controles={<Menu opciones={RANGOS} valor={rango} onChange={setRango} ariaLabel="Periodo" />}>
      {isLoading ? <WidgetLoading /> : isError || !data ? <WidgetError /> : (
        <>
          <Cifra valor={data.total.at(-1)} tipo="signo">
            {c && desde ? (
              <>
                <ConSigno valor={c.importe}>{c.pct != null && ` (${pctConSigno(c.pct)})`}</ConSigno> desde el {fechaCorta(desde)}
              </>
            ) : 'Sin datos anteriores'}
          </Cifra>
          <div className={s.lienzo}>
            <div>
              <GraficoEvolucion
                leyenda={false}
                fechas={data.fechas}
                series={SERIES.map((x) => ({ ...x, valores: data[x.de] }))}
              />
            </div>
          </div>
          <div className={s.leyenda}>
            {SERIES.map((x) => <span key={x.de}><i style={{ background: x.color }} />{x.nombre}</span>)}
          </div>
        </>
      )}
    </WidgetFrame>
  )
}
