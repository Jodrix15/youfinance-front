import { useState } from 'react'
import { useGastosCategoria, useMovimientos } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { PALETTE } from '@/lib/chartSetup'
import { formatEur } from '@/lib/format'
import { diaDeCorte, gastoPorCategoria, mesDe, sumarMeses } from '@/lib/gastos'
import { MESES_CORTOS, MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { gastosDelMes } from './enlaces'
import { Pasos, Pie, Tarta } from './piezas'
import WidgetFrame from './WidgetFrame'
import { WidgetEmpty, WidgetError, WidgetLoading } from './WidgetState'

export default function GastosCategoriaWidget() {
  // Meses desde el actual (0 = este), igual que en gastos fijos.
  const [n, setN] = useState(0)
  const hoy = new Date()
  const mes = sumarMeses(mesDe(hoy), n)
  // Agregado por categoría del mes, calculado en el backend (ya viene ordenado desc).
  const { data, isLoading, isError } = useGastosCategoria(mes)

  // Cambio frente al mes anterior. Un mes a medias se compara con los mismos días.
  const { data: movimientos } = useMovimientos()
  const anterior = sumarMeses(mes, -1)
  const corte = diaDeCorte(mes, hoy)
  const ahora = gastoPorCategoria(movimientos ?? [], mes, corte)
  const antes = gastoPorCategoria(movimientos ?? [], anterior, corte)
  // En el futuro no hay nada que comparar.
  const comparar = !!movimientos && n <= 0 && antes.size > 0
  const suma = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0)
  const diferencia = Math.round((suma(ahora) - suma(antes)) * 100) / 100
  const idDe = (nombre: string) =>
    movimientos?.find((m) => m.tipoMovimiento === 'GASTO' && m.categoriaNombre === nombre)?.categoriaId

  const partes = (data ?? []).map((d, i) => {
    const nombre = d.categoria ?? 'Otros'
    const id = idDe(nombre)
    return {
      nombre,
      valor: Number(d.total || 0),
      // Color elegido en la categoría; las que aún no tienen uno caen en la paleta.
      color: d.color ?? PALETTE[i % PALETTE.length],
      // «Otros» son gastos sin categoría y no tiene página.
      a: id ? `/categorias/${id}` : undefined,
      cambio: comparar ? (ahora.get(nombre) ?? 0) - (antes.get(nombre) ?? 0) : undefined,
    }
  })
  const mesAnterior = MESES_LARGOS[anterior.mes - 1]

  return (
    <WidgetFrame controles={
      <Pasos que="Mes" texto={`${mayuscula(MESES_CORTOS[mes.mes - 1])} ${mes.anio}`} onPaso={(x) => setN(n + x)} />
    }>
      {isLoading ? <WidgetLoading /> : isError ? <WidgetError /> : partes.length === 0 ? (
        <WidgetEmpty message="Sin gastos este mes." />
      ) : (
        <>
          <Tarta centimos partes={partes} total={partes.reduce((a, p) => a + p.valor, 0)} debajo={`en ${MESES_LARGOS[mes.mes - 1]}`} />
          <Pie enlace={{ a: gastosDelMes(mes), texto: 'Ver gastos' }}>
            {comparar && (
              <>
                {diferencia === 0 ? 'Lo mismo' : (
                  <b style={{ color: colorCifra('subida', diferencia) }}>{formatEur(Math.abs(diferencia))} {diferencia > 0 ? 'más' : 'menos'}</b>
                )}{' '}
                que {corte === 1 ? `el 1 de ${mesAnterior}` : corte ? `del 1 al ${corte} de ${mesAnterior}` : `en ${mesAnterior}`}
              </>
            )}
          </Pie>
        </>
      )}
    </WidgetFrame>
  )
}
