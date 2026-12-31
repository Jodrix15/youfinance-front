import { useMemo, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCategorias, useCuentas, useHuchas } from '@/hooks/useFinance'
import Select from '@/components/ui/Select'
import { StatCard, StatGrid } from '@/components/ui/StatCard'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import { importacionApi, type LecturaCsv, type MovimientoLeido } from '@/lib/importarCsv'
import { notifyError, notifyOk } from '@/lib/notify'
import { prepararLineas } from '@/lib/reconocerTraspasos'
import CrearHuchasModal from '@/components/importar/CrearHuchasModal'
import { enumerar } from '@/components/patrimonio/comun'
import mov from './Movimientos.module.css'
import s from './ImportarMovimientos.module.css'

/** Lo elegido en Categoría: '' = no importar, 'cat:ID' = categoría, 'cta:ID' = transferencia, 'huc:ID' = hucha. */
type Destino = string
const idDe = (d: Destino) => Number(d.slice(4))

export default function ImportarMovimientos() {
  const cuentaId = Number(useParams().id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const cuentas = useCuentas()
  const categorias = useCategorias()
  const enHuchas = useHuchas()

  const [lectura, setLectura] = useState<LecturaCsv | null>(null)
  const [desde, setDesde] = useState('')
  /** Lo que ha elegido el usuario, por número de línea. Manda sobre lo reconocido, también si es ''. */
  const [elegidos, setElegidos] = useState<Record<number, Destino>>({})
  const [marcadas, setMarcadas] = useState<ReadonlySet<number>>(new Set())
  const [paraVarias, setParaVarias] = useState<{ sale: Destino; entra: Destino }>({ sale: '', entra: '' })
  const [creando, setCreando] = useState(false)

  const leer = useMutation({ mutationFn: (f: File) => importacionApi.leer(cuentaId, f) })
  const importar = useMutation({
    mutationFn: (lineas: Parameters<typeof importacionApi.importar>[1]) =>
      importacionApi.importar(cuentaId, lineas),
    // Cambia saldos, históricos y todos los agregados: se refresca todo.
    onSuccess: () => qc.invalidateQueries(),
  })

  const cuenta = cuentas.data?.find((c) => c.id === cuentaId)
  const esInversion = cuenta?.tipo === 'INVERSION'

  const repartida = enHuchas.data?.cuentas.find((c) => c.id === cuentaId)
  const conToda = enHuchas.data?.huchas.some((h) => h.cuentaId === cuentaId && !h.archivadaEl && h.todaLaCuenta)
  const huchas = useMemo(
    () => (enHuchas.data?.huchas ?? []).filter((h) => h.cuentaId === cuentaId && !h.archivadaEl && !h.todaLaCuenta),
    [enHuchas.data, cuentaId],
  )

  const otras = useMemo(
    () => (cuentas.data ?? []).filter((c) => c.id !== cuentaId && !c.cerradaEl).map((c) => ({ id: c.id, nombre: c.nombreCuenta })),
    [cuentas.data, cuentaId],
  )
  const { movimientos, apartadas, reconocidas } = useMemo(
    () => prepararLineas(lectura?.movimientos ?? [], huchas, otras),
    [lectura, huchas, otras],
  )

  // Solo tus categorías: aquí no se puede crear ninguna.
  const opciones = useMemo(() => {
    const categoriasDe = (entra: boolean) =>
      opcionesCategoria(
        (categorias.data ?? [])
          .filter((c) => c.tipo === (entra ? 'INGRESO' : 'GASTO'))
          // Una cuenta de inversión no admite gastos, y sus ingresos son de la familia Inversión.
          .filter((c) => !esInversion || c.origenIngreso === 'INVERSION'),
        (c) => `cat:${c.id}`,
        (c) => c.nombre,
      )
    // `entraEnHucha` es al revés que en la cuenta: lo que sale de lo libre entra en la hucha.
    const deHuchas = (entraEnHucha: boolean) =>
      huchas.map((h) => ({
        value: `huc:${h.id}`,
        label: `${entraEnHucha ? 'A' : 'De'} la hucha ${h.nombre}`,
        grupo: 'Huchas',
      }))
    const para = (entra: boolean) => [
      { value: '', label: 'Sin categoría' },
      ...categoriasDe(entra),
      ...deHuchas(!entra),
      ...otras.map((c) => ({
        value: `cta:${c.id}`,
        label: `Transferencia ${entra ? 'desde' : 'a'} ${c.nombre}`,
        grupo: 'Otra cuenta',
      })),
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
  }, [categorias.data, otras, esInversion, huchas])

  if (cuentas.isLoading || categorias.isLoading || enHuchas.isLoading)
    return <p style={{ color: 'var(--tx2)' }}>Cargando…</p>
  const error = cuentas.error ?? categorias.error
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!cuenta) return <p style={{ color: 'var(--tx2)' }}>Cuenta no encontrada.</p>

  const seReconoce = (m: MovimientoLeido) => {
    const r = reconocidas[m.linea]
    return r?.segura && r.destino && !m.posibleRepetido && !r.doble ? r.destino : ''
  }
  const destinoDe = (m: MovimientoLeido): Destino => elegidos[m.linea] ?? seReconoce(m)
  const esDeHucha = (m: MovimientoLeido) => reconocidas[m.linea]?.titulo != null
  /** Lo que se ve: en un traspaso a una hucha, + es que entra en ella. */
  const importeVisto = (m: MovimientoLeido) => {
    const entra = reconocidas[m.linea]?.entra
    return entra == null ? Number(m.importe) : Math.abs(Number(m.importe)) * (entra ? 1 : -1)
  }
  /** Lo que se guarda: visto desde la cuenta, lo que entra en una hucha resta. */
  const importeReal = (m: MovimientoLeido) => (esDeHucha(m) ? -importeVisto(m) : Number(m.importe))

  const enFecha = (m: MovimientoLeido) => !desde || m.fecha >= desde
  const visibles = movimientos.filter(enFecha)
  const fueraVisibles = apartadas.filter(enFecha)
  const listos = visibles.filter((m) => destinoDe(m) !== '')
  // Una línea de hucha mueve dinero dentro de la cuenta: no cambia su saldo.
  const aUnaHucha = (m: MovimientoLeido) => destinoDe(m).startsWith('huc:')
  const sumar = (l: MovimientoLeido[]) => l.reduce((total, m) => total + importeReal(m), 0)
  const saldoFinal = Number(cuenta.saldo) + sumar(listos.filter((m) => !aUnaHucha(m)))
  const aHuchas = -sumar(listos.filter(aUnaHucha))

  /** Huchas que nombra el archivo y no están en la cuenta. */
  const faltan = new Map<string, { nombre: string; parecida?: string }>()
  if (repartida && !conToda)
    for (const m of visibles) {
      const r = reconocidas[m.linea]
      if (r?.titulo && !r.segura && !r.ambigua && !faltan.has(r.titulo.toLowerCase()))
        faltan.set(r.titulo.toLowerCase(), { nombre: r.titulo, parecida: huchas.find((h) => `huc:${h.id}` === r.destino)?.nombre })
    }

  const marcables = visibles.filter((m) => !esDeHucha(m))
  const seleccion = marcables.filter((m) => marcadas.has(m.linea))
  const sinPoner = marcables.filter((m) => destinoDe(m) === '')
  const haySale = seleccion.some((m) => m.importe < 0)
  const hayEntra = seleccion.some((m) => m.importe > 0)
  const quitarMarcas = () => {
    setMarcadas(new Set())
    setParaVarias({ sale: '', entra: '' })
  }
  const elegir = (linea: number, v: Destino) => setElegidos((d) => ({ ...d, [linea]: v }))
  function aplicarAVarias() {
    const nuevos = seleccion.flatMap((m) => {
      const v = m.importe > 0 ? paraVarias.entra : paraVarias.sale
      return v ? [[m.linea, v] as const] : []
    })
    setElegidos((d) => ({ ...d, ...Object.fromEntries(nuevos) }))
    quitarMarcas()
  }

  const ocupado = leer.isPending || importar.isPending
  /** Avisos de una línea. */
  function info(m: MovimientoLeido) {
    const r = reconocidas[m.linea]
    const puesto = destinoDe(m)
    const nombre = r?.destino?.startsWith('huc:')
      ? huchas.find((h) => h.id === idDe(r.destino!))?.nombre
      : otras.find((c) => r?.destino && c.id === idDe(r.destino))?.nombre
    const esHucha = r?.destino?.startsWith('huc:')
    return (
      <>
        {m.posibleRepetido && <span data-aviso>Posible repetido: ya hay uno igual</span>}
        {r?.doble && <span data-aviso>Sale dos veces: elige solo una</span>}
        {r?.ambigua && puesto === '' && <span data-aviso>Encajan varias huchas: elige una</span>}
        {r?.titulo && !r.segura && !r.ambigua && puesto === '' && <span data-aviso>No existe la hucha {r.titulo}</span>}
        {r?.segura && puesto === r.destino && <span data-bien>{esHucha ? 'Hucha reconocida' : 'Cuenta reconocida'}</span>}
        {r?.destino && puesto === '' && !m.posibleRepetido && (
          <button type="button" disabled={importar.isPending} onClick={() => elegir(m.linea, r.destino!)}>
            ¿Es {esHucha ? 'la hucha' : 'una transferencia con'} {nombre}?
          </button>
        )}
      </>
    )
  }
  const cifra = (nombre: string, antes: number, despues: number) => (
    <StatCard
      label={nombre}
      value={formatEur(despues)}
      hint={Math.abs(despues - antes) < 0.005 ? 'sin cambios' : `antes, ${formatEur(antes)}`}
      color={despues < 0 ? 'var(--down)' : undefined}
    />
  )

  async function elegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const archivo = input.files?.[0]
    if (!archivo) return
    if (archivo.size > 1024 * 1024) {
      input.value = ''
      notifyError('El archivo pesa más de 1 MB. Divídelo por fechas.')
      return
    }
    setLectura(null)
    setElegidos({})
    quitarMarcas()
    try {
      setLectura(await leer.mutateAsync(archivo))
    } catch (err) {
      input.value = ''
      notifyError(err)
    }
  }

  async function guardar() {
    const guardadas = new Set(listos.map((m) => m.linea))
    try {
      const { importados } = await importar.mutateAsync(
        listos.map((m) => {
          const destino = destinoDe(m)
          return {
            fecha: m.fecha,
            importe: importeReal(m),
            descripcion: m.descripcion || undefined,
            ...(destino.startsWith('cat:')
              ? { categoriaId: idDe(destino) }
              : destino.startsWith('huc:')
                ? { huchaId: idDe(destino) }
                : { otraCuentaId: idDe(destino) }),
          }
        }),
      )
      notifyOk(importados === 1 ? '1 movimiento importado' : `${importados} movimientos importados`)
      // Quedan en pantalla los que faltan, para seguir por tandas.
      // Las mitades apartadas se van con ellas: si no, volverían a salir como nuevas.
      const fuera = new Set(apartadas.map((m) => m.linea))
      setLectura((l) => l && { ...l, movimientos: l.movimientos.filter((m) => !guardadas.has(m.linea) && !fuera.has(m.linea)) })
      setElegidos({})
      quitarMarcas()
    } catch (err) {
      notifyError(err)
    }
  }

  return (
    <div>
      <div
        className={mov.header}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
      >
        <div>
          <h1>Importar movimientos</h1>
          <p>{cuenta.nombreCuenta}</p>
        </div>
        <button type="button" className={mov.btnGhost} onClick={() => navigate(`/movimientos?cuenta=${cuentaId}`)}>
          ← Movimientos
        </button>
      </div>

      <div className={`card ${mov.cardBlock}`}>
        <div className="sec-title">Archivo CSV</div>
        <input
          type="file"
          accept=".csv,.txt,text/csv"
          className={s.file}
          aria-label="Archivo CSV"
          onChange={elegirArchivo}
          disabled={ocupado}
        />
        <p className={mov.hint}>
          {leer.isPending
            ? 'Leyendo…'
            : 'Después eliges la categoría de cada movimiento. No se guarda nada hasta que lo confirmes.'}
        </p>
        {lectura && lectura.avisos.length > 0 && (
          <details className={s.avisos}>
            <summary>
              {lectura.avisos.length === 1
                ? '1 línea se ha quedado fuera'
                : `${lectura.avisos.length} líneas se han quedado fuera`}
            </summary>
            <ul>
              {lectura.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {lectura && (
        <StatGrid>
          {cifra('Saldo', Number(cuenta.saldo), saldoFinal)}
          {repartida && huchas.length > 0 && (
            <>
              {cifra('Libre', Number(repartida.libre), saldoFinal - Number(repartida.enHuchas) - aHuchas)}
              {cifra('En huchas', Number(repartida.enHuchas), Number(repartida.enHuchas) + aHuchas)}
            </>
          )}
        </StatGrid>
      )}
      {lectura && faltan.size > 0 && (
        <div className={`card ${mov.cardBlock} ${s.faltan}`} role="status">
          <span>
            <strong>
              {faltan.size === 1 ? 'En el archivo hay una hucha que no tienes' : `En el archivo hay ${faltan.size} huchas que no tienes`} en esta cuenta:
            </strong>{' '}
            {enumerar([...faltan.values()].map((h) => h.nombre))}.
          </span>
          <button type="button" className={mov.btn} onClick={() => setCreando(true)}>{faltan.size === 1 ? 'Crearla' : `Crear las ${faltan.size}`}</button>
        </div>
      )}
      {lectura && (
        <div className={`card ${mov.cardBlock}`}>
          <div className={s.bar}>
            <div className={s.field}>
              <label htmlFor="importar-desde">Importar desde</label>
              <input
                id="importar-desde"
                type="date"
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div className={s.resumen}>
              <div>
                <strong>{listos.length}</strong> de {visibles.length} con categoría
              </div>
            </div>
            <button
              type="button"
              className={mov.btn}
              onClick={guardar}
              disabled={ocupado || listos.length === 0}
            >
              {importar.isPending ? 'Importando…' : `Importar ${listos.length}`}
            </button>
          </div>
          <p className={mov.hint} style={{ marginBottom: 12 }}>
            Deja fuera lo anterior al saldo inicial de la cuenta: ya está contado en él. El saldo
            resultante debería coincidir con el de tu banco.
            {repartida && ' Lo que entra o sale de una hucha no cambia el saldo.'}
          </p>

          {seleccion.length > 0 && (
            <div className={s.varias} role="group" aria-label="Categoría para las marcadas">
              <strong>{seleccion.length} {seleccion.length === 1 ? 'seleccionada' : 'seleccionadas'}</strong>
              {haySale && (
                <Select
                  value={paraVarias.sale}
                  placeholder={hayEntra ? 'Categoría de los gastos' : 'Elige la categoría'}
                  options={opciones.soloSale}
                  onChange={(v) => setParaVarias((p) => ({ ...p, sale: v }))}
                  ariaLabel="Categoría de los gastos marcados"
                  buscable
                />
              )}
              {hayEntra && (
                <Select
                  value={paraVarias.entra}
                  placeholder={haySale ? 'Categoría de los ingresos' : 'Elige la categoría'}
                  options={opciones.soloEntra}
                  onChange={(v) => setParaVarias((p) => ({ ...p, entra: v }))}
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
          {visibles.length === 0 ? (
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
                      checked={seleccion.length > 0 && sinPoner.every((m) => marcadas.has(m.linea))}
                      disabled={importar.isPending || (seleccion.length === 0 && sinPoner.length === 0)}
                      onChange={(e) => (e.target.checked ? setMarcadas(new Set(sinPoner.map((m) => m.linea))) : quitarMarcas())}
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
                {visibles.map((m) => {
                  const importe = importeVisto(m)
                  const titulada = esDeHucha(m)
                  const texto = m.descripcion || m.fecha
                  return (
                    <tr key={m.linea} data-marcada={(!titulada && marcadas.has(m.linea)) || undefined}>
                      <td className={s.marca}>
                        {!titulada && (
                          <input
                            type="checkbox"
                            aria-label={`Marcar ${texto}`}
                            checked={marcadas.has(m.linea)}
                            disabled={importar.isPending}
                            onChange={() =>
                              setMarcadas((l) => {
                                const n = new Set(l)
                                if (!n.delete(m.linea)) n.add(m.linea)
                                return n
                              })}
                          />
                        )}
                      </td>
                      <td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{m.fecha}</td>
                      <td data-label="Descripción"><span>{m.descripcion || '—'}</span></td>
                      <td data-label="Info" className={s.info}><div>{info(m)}</div></td>
                      <td data-label="Importe" className={mov.amount} style={{ color: importe > 0 ? 'var(--up)' : 'var(--down)' }}>
                        {importe > 0 ? '+' : '−'}
                        {formatEur(Math.abs(importe))}
                      </td>
                      <td data-label="Categoría">
                        <Select
                          className={s.asignar}
                          value={destinoDe(m)}
                          options={titulada ? (importe > 0 ? opciones.aHucha : opciones.deHucha) : importe > 0 ? opciones.entra : opciones.sale}
                          onChange={(v) => elegir(m.linea, v)}
                          disabled={importar.isPending}
                          ariaLabel={`Categoría de ${texto}`}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {fueraVisibles.length > 0 && (
            <details className={s.avisos}>
              <summary>
                {fueraVisibles.length === 1
                  ? '1 línea se queda fuera: es la otra mitad de un traspaso a una hucha'
                  : `${fueraVisibles.length} líneas se quedan fuera: son la otra mitad de un traspaso a una hucha`}
              </summary>
              <ul>
                {fueraVisibles.map((m) => (
                  <li key={m.linea}>{m.fecha} · {m.descripcion} · {formatEur(Number(m.importe))}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {creando && repartida && (
        <CrearHuchasModal cuentaId={cuentaId} libre={Number(repartida.libre)} huchas={[...faltan.values()]} onClose={() => setCreando(false)} />
      )}
    </div>
  )
}
