import { useMemo, useState } from 'react'
import Select from '@/components/ui/Select'
import { useCategorias } from '@/hooks/useFinance'
import { colorCifra } from '@/lib/cifras'
import { formatEur } from '@/lib/format'
import {
  apuntadasDe, claveRecordar, destinoDe, esDeHucha, idDe, importeVisto, type Destino, type Elecciones, type Linea, type Vista,
} from '@/lib/importacion'
import type { Pareja } from '@/lib/importarCsv'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import mov from '@/pages/Movimientos.module.css'
import s from '@/pages/ImportarMovimientos.module.css'

interface Props {
  vista: Vista
  /** Las que no van en una transferencia entre dos archivos. */
  lineas: Linea[]
  elecciones: Elecciones
  ocupado: boolean
  onElegir: (nuevos: Record<string, Destino>) => void
  onEmparejar: (clave: string, p: Pareja) => void
  onRecordar: (clave: string, cuentaId: number | null) => void
  onOlvidar: (cuentaId: number, id: number) => void
}

/** Las líneas de un archivo, para ponerles categoría de una en una o a varias marcadas. */
export default function LineasArchivo({ vista: v, lineas, elecciones: e, ocupado, onElegir, onEmparejar, onRecordar, onOlvidar }: Props) {
  const categorias = useCategorias()
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [paraVarias, setParaVarias] = useState<{ sale: Destino; entra: Destino }>({ sale: '', entra: '' })

  // Solo tus categorías: aquí no se puede crear ninguna.
  const opciones = useMemo(() => {
    const categoriasDe = (entra: boolean) =>
      opcionesCategoria(
        (categorias.data ?? [])
          .filter((c) => c.tipo === (entra ? 'INGRESO' : 'GASTO'))
          // Una cuenta de inversión no admite gastos, y sus ingresos son de la familia Inversión.
          .filter((c) => !v.cuenta.inversion || c.origenIngreso === 'INVERSION'),
        (c) => `cat:${c.id}`,
        (c) => c.nombre,
      )
    // `entraEnHucha` es al revés que en la cuenta: lo que sale de lo libre entra en la hucha.
    const deHuchas = (entraEnHucha: boolean) =>
      v.huchas.map((h) => ({ value: `huc:${h.id}`, label: `${entraEnHucha ? 'A' : 'De'} la hucha ${h.nombre}`, grupo: 'Huchas' }))
    const para = (entra: boolean) => [
      { value: '', label: 'Sin categoría' },
      ...categoriasDe(entra),
      ...deHuchas(!entra),
      ...v.otras.map((c) => ({ value: `cta:${c.id}`, label: `Transferencia ${entra ? 'desde' : 'a'} ${c.nombre}`, grupo: 'Otra cuenta' })),
    ]
    return {
      entra: para(true),
      sale: para(false),
      soloEntra: categoriasDe(true),
      soloSale: categoriasDe(false),
      // El banco dice que es de una hucha: nunca es un gasto ni un ingreso.
      aHucha: [{ value: '', label: '—' }, ...deHuchas(true)],
      deHucha: [{ value: '', label: '—' }, ...deHuchas(false)],
    }
  }, [categorias.data, v.cuenta.inversion, v.huchas, v.otras])

  const marcables = lineas.filter((l) => !esDeHucha(l))
  const seleccion = marcables.filter((l) => marcadas.has(l.clave))
  const sinPoner = marcables.filter((l) => destinoDe(v, l, e) === '')
  const haySale = seleccion.some((l) => l.m.importe < 0)
  const hayEntra = seleccion.some((l) => l.m.importe > 0)
  const quitarMarcas = () => {
    setMarcadas(new Set())
    setParaVarias({ sale: '', entra: '' })
  }
  function aplicarAVarias() {
    onElegir(Object.fromEntries(seleccion.flatMap((l) => {
      const d = l.m.importe > 0 ? paraVarias.entra : paraVarias.sale
      return d ? [[l.clave, d]] : []
    })))
    quitarMarcas()
  }

  /** Avisos de una línea. */
  function info(l: Linea) {
    const { m, r } = l
    const puesto = destinoDe(v, l, e)
    const esHucha = r?.destino?.startsWith('huc:')
    const nombre = r?.destino && (esHucha ? v.huchas : v.otras).find((x) => x.id === idDe(r.destino!))?.nombre
    const nombreDe = (id: number) => v.otras.find((c) => c.id === id)?.nombre
    const nueva = puesto.startsWith('huc:') && idDe(puesto) < 0 && v.huchas.find((h) => h.id === idDe(puesto))
    const pareja = e.emparejadas[l.clave]
    const propuestas = pareja ? [] : apuntadasDe(v, l, e).filter((p) => puesto === '' || puesto === `cta:${p.cuentaId}`)
    const texto = claveRecordar(v, l)
    const cuentaPuesta = puesto.startsWith('cta:') ? idDe(puesto) : undefined
    const porTexto = r?.segura && puesto === r.destino
    const guardada = cuentaPuesta != null && !porTexto && !pareja && m.recordada?.cuentaId === cuentaPuesta && e.recordar[texto] == null
    if (m.posibleRepetido && puesto === '') return <span data-aviso>Posible repetido: ya hay uno igual</span>
    return (
      <>
        {m.posibleRepetido && <span data-aviso>Posible repetido: ya hay uno igual</span>}
        {r?.sinNombre && puesto === '' && (
          <span data-aviso>
            {v.huchas.length === 0 ? 'Retirada de una hucha: aún no hay ninguna en esta cuenta' : r.destino ? 'Retirada de una hucha' : 'Retirada de una hucha: elige cuál'}
          </span>
        )}
        {r?.otraMitad && <span data-aviso>Puede ser lo que ha salido de la hucha: no la importes dos veces</span>}
        {m.deHucha && !esDeHucha(l) && <span data-aviso>El banco la da como línea de una hucha</span>}
        {r?.doble && <span data-aviso>Sale dos veces: elige solo una</span>}
        {r?.ambigua && puesto === '' && <span data-aviso>Encajan varias huchas: elige una</span>}
        {r?.titulo && !r.segura && !r.ambigua && puesto === '' && <span data-aviso>No existe la hucha {r.titulo}</span>}
        {nueva ? <span data-bien>Se creará la hucha {nueva.nombre}</span>
          : porTexto && <span data-bien>{esHucha ? 'Hucha reconocida' : 'Cuenta reconocida'}</span>}
        {pareja && <span data-bien>Pareja: {nombreDe(pareja.cuentaId)}, {pareja.fecha}</span>}
        {propuestas.map((p) => (
          <div key={p.movimientoId} className={s.propuesta}>
            <button type="button" title={p.descripcion ?? undefined} disabled={ocupado} onClick={() => onEmparejar(l.clave, p)}>
              ¿Es la transferencia con {nombreDe(p.cuentaId)} del {p.fecha}?
            </button>
            <span data-aviso>
              Allí es un {m.importe > 0 ? 'gasto' : 'ingreso'}{p.categoria ? ` (${p.categoria})` : ''}: pasará a transferencia
            </span>
          </div>
        ))}
        {guardada && (
          <span>
            Cuenta recordada{' · '}
            <button type="button" className={s.olvidar} disabled={ocupado} onClick={() => onOlvidar(v.cuenta.id, m.recordada!.id)}>Olvidar</button>
          </span>
        )}
        {cuentaPuesta != null && !porTexto && !pareja && !guardada && !!m.descripcion?.trim() && (
          <label>
            <input
              type="checkbox"
              checked={e.recordar[texto] === cuentaPuesta}
              disabled={ocupado}
              onChange={(ev) => {
                // La línea conserva su cuenta aunque se desmarque.
                onElegir({ [l.clave]: puesto })
                onRecordar(texto, ev.target.checked ? cuentaPuesta : null)
              }}
            />
            Recordar para este texto
          </label>
        )}
        {r?.destino && propuestas.length === 0 && puesto === '' && (
          <button type="button" disabled={ocupado} onClick={() => onElegir({ [l.clave]: r.destino! })}>
            ¿Es {esHucha ? 'la hucha' : 'una transferencia con'} {nombre}?
          </button>
        )}
      </>
    )
  }

  return (
    <>
      {seleccion.length > 0 && (
        <div className={s.varias} role="group" aria-label="Categoría para las marcadas">
          <strong>{seleccion.length} {seleccion.length === 1 ? 'seleccionada' : 'seleccionadas'}</strong>
          {haySale && (
            <Select
              value={paraVarias.sale}
              placeholder={hayEntra ? 'Categoría de los gastos' : 'Elige la categoría'}
              options={opciones.soloSale}
              onChange={(d) => setParaVarias((p) => ({ ...p, sale: d }))}
              ariaLabel="Categoría de los gastos marcados"
              buscable
            />
          )}
          {hayEntra && (
            <Select
              value={paraVarias.entra}
              placeholder={haySale ? 'Categoría de los ingresos' : 'Elige la categoría'}
              options={opciones.soloEntra}
              onChange={(d) => setParaVarias((p) => ({ ...p, entra: d }))}
              ariaLabel="Categoría de los ingresos marcados"
              buscable
            />
          )}
          <button
            type="button"
            className={mov.btn}
            onClick={aplicarAVarias}
            disabled={!((haySale && paraVarias.sale) || (hayEntra && paraVarias.entra))}
          >
            Aplicar
          </button>
          <button type="button" className={s.quitar} onClick={quitarMarcas}>Quitar selección</button>
        </div>
      )}
      {lineas.length === 0 ? (
        <p className={mov.empty}>No quedan movimientos por importar.</p>
      ) : (
        <table className={`${mov.movTable} ${s.tabla}`}>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Marcar las que no tienen categoría"
                  title="Marcar las que no tienen categoría"
                  checked={seleccion.length > 0 && sinPoner.every((l) => marcadas.has(l.clave))}
                  disabled={ocupado || (seleccion.length === 0 && sinPoner.length === 0)}
                  onChange={(ev) => (ev.target.checked ? setMarcadas(new Set(sinPoner.map((l) => l.clave))) : quitarMarcas())}
                />
              </th>
              <th>Fecha</th>
              <th>Descripción</th>
              <th>Info</th>
              <th>Importe</th>
              <th>Categoría</th>
            </tr>
          </thead>
          <tbody>
            {lineas.map((l) => {
              const importe = importeVisto(l)
              const suya = esDeHucha(l)
              const texto = l.m.descripcion || l.m.fecha
              return (
                <tr key={l.clave} data-marcada={(!suya && marcadas.has(l.clave)) || undefined}>
                  <td className={s.marca}>
                    {!suya && (
                      <input
                        type="checkbox"
                        aria-label={`Marcar ${texto}`}
                        checked={marcadas.has(l.clave)}
                        disabled={ocupado}
                        onChange={() =>
                          setMarcadas((x) => {
                            const n = new Set(x)
                            if (!n.delete(l.clave)) n.add(l.clave)
                            return n
                          })}
                      />
                    )}
                  </td>
                  <td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{l.m.fecha}</td>
                  <td data-label="Descripción"><span>{l.m.descripcion || '—'}</span></td>
                  <td data-label="Info" className={s.info}><div>{info(l)}</div></td>
                  <td data-label="Importe" className={mov.amount} style={{ color: colorCifra('signo', importe) }}>
                    {importe > 0 ? '+' : '−'}
                    {formatEur(Math.abs(importe))}
                  </td>
                  <td data-label="Categoría">
                    <Select
                      className={s.asignar}
                      value={destinoDe(v, l, e)}
                      options={suya ? (importe > 0 ? opciones.aHucha : opciones.deHucha) : importe > 0 ? opciones.entra : opciones.sale}
                      onChange={(d) => onElegir({ [l.clave]: d })}
                      disabled={ocupado}
                      ariaLabel={`Categoría de ${texto}`}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {v.fuera.length > 0 && (
        <details className={s.avisos}>
          <summary>
            {v.fuera.length === 1
              ? '1 línea se queda fuera: es la otra mitad de un traspaso a una hucha'
              : `${v.fuera.length} líneas se quedan fuera: son la otra mitad de un traspaso a una hucha`}
          </summary>
          <ul>
            {v.fuera.map((m) => (
              <li key={m.linea}>{m.fecha} · {m.descripcion} · {formatEur(Number(m.importe))}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
