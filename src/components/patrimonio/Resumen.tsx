import { Link } from 'react-router-dom'
import { totalMeDeben } from '@/components/deudas/prestamos'
import { usePrestamos } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { descargarCsv, texto } from '@/lib/exportarCsv'
import { hoyISO } from '@/lib/fecha'
import { formatEur } from '@/lib/format'
import type { ElementoPatrimonio } from '@/types/api'
import { detalleElemento, nombreElemento, type Grupo } from './comun'
import s from '@/pages/Cuentas.module.css'

interface Props {
  grupos: Grupo[]
  elementos: ElementoPatrimonio[]
  subtotal: (g: Grupo) => number
}

/** Cuánto pesa cada grupo en lo que se tiene y en lo que se debe. */
export default function Resumen({ grupos, elementos, subtotal }: Props) {
  const teDeben = totalMeDeben(usePrestamos().data ?? [])

  function descargar() {
    const filas = elementos.map((e) => {
      const g = grupos.find((x) => x.clave === e.grupo)
      const valor = e.clase === 'DEUDA' ? -Number(e.valor) : Number(e.valor)
      return [
        texto(g?.titulo),
        texto(nombreElemento(e)),
        texto(detalleElemento(e)),
        valor.toFixed(2).replace('.', ','),
        e.excluida ? 'No' : 'Sí',
        e.actualizado ?? '',
      ].join(';')
    })
    const cabecera = 'Grupo;Nombre;Tipo;Valor;Cuenta en el patrimonio;Actualizado'
    descargarCsv('\uFEFF' + [cabecera, ...filas].join('\r\n') + '\r\n', `cuentas-${hoyISO()}.csv`)
  }

  const lado = (titulo: string, deDeudas: boolean) => {
    const lista = grupos
      .filter((g) => g.deDeudas === deDeudas)
      .map((g) => ({ g, v: subtotal(g) }))
      .filter((x) => x.v !== 0)
    const total = lista.reduce((t, x) => t + x.v, 0)
    return (
      <>
        <div className={s.ladoTitulo}>
          <span>{titulo}</span>
          <span style={{ color: colorCifra(deDeudas ? 'deuda' : 'signo', total) }}>{formatEur(total)}</span>
        </div>
        <div className={s.barra} aria-hidden="true">
          {lista.map(({ g, v }) => v > 0 && <i key={g.clave} style={{ flex: v, background: g.color }} />)}
        </div>
        {lista.length === 0 && <p className={s.nota}>Nada por aquí.</p>}
        {lista.map(({ g, v }) => (
          <div key={g.clave} className={s.linea}>
            <span><i className={s.punto} style={{ background: g.color }} />{g.titulo}</span>
            <b style={{ color: colorCifra(deDeudas ? 'deuda' : 'saldo', v) }}>{formatEur(v)}</b>
          </div>
        ))}
      </>
    )
  }

  return (
    <aside className={`card ${s.resumen}`} aria-label="Resumen">
      <h2>Resumen</h2>
      {lado('Lo que tienes', false)}
      <hr />
      {lado('Lo que debes', true)}
      {teDeben > 0 && (
        <div className={`${s.linea} ${s.teDeben}`}>
          <span>Te deben<small>No suma en el patrimonio hasta que te lo devuelvan</small></span>
          <b><Link to="/deudas/me-deben">{formatEur(teDeben)}</Link></b>
        </div>
      )}
      <hr />
      <button type="button" className={s.enlace} onClick={descargar}>Descargar CSV</button>
    </aside>
  )
}
