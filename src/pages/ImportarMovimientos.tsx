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
import { reconocerHuchas } from '@/lib/reconocerHucha'
import mov from './Movimientos.module.css'
import s from './ImportarMovimientos.module.css'

/** Destino de una línea: '' = no importar, 'cat:ID' = categoría, 'cta:ID' = transferencia, 'huc:ID' = hucha. */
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
  // Por número de línea del archivo. Lo que no está aquí no se importa.
  const [destinos, setDestinos] = useState<Record<number, Destino>>({})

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
  const huchas = useMemo(
    () => (enHuchas.data?.huchas ?? []).filter((h) => h.cuentaId === cuentaId && !h.archivadaEl && !h.todaLaCuenta),
    [enHuchas.data, cuentaId],
  )

  const reconocidas = useMemo(() => reconocerHuchas(lectura?.movimientos ?? [], huchas), [lectura, huchas])

  // Solo tus categorías: aquí no se puede crear ninguna.
  const opciones = useMemo(() => {
    const para = (entra: boolean) => [
      { value: '', label: 'No importar' },
      ...huchas.map((h) => ({
        value: `huc:${h.id}`,
        label: `${entra ? 'De' : 'A'} ${h.nombre}`,
        grupo: entra ? 'De una hucha' : 'A una hucha',
      })),
      ...opcionesCategoria(
        (categorias.data ?? [])
          .filter((c) => c.tipo === (entra ? 'INGRESO' : 'GASTO'))
          // Una cuenta de inversión no admite gastos, y sus ingresos son de la familia Inversión.
          .filter((c) => !esInversion || c.origenIngreso === 'INVERSION'),
        (c) => `cat:${c.id}`,
        (c) => c.nombre,
      ),
      ...(cuentas.data ?? [])
        .filter((c) => c.id !== cuentaId && !c.cerradaEl)
        .map((c) => ({
          value: `cta:${c.id}`,
          label: `Transferencia ${entra ? 'desde' : 'a'} ${c.nombreCuenta}`,
          grupo: 'Otra cuenta',
        })),
    ]
    return { entra: para(true), sale: para(false) }
  }, [categorias.data, cuentas.data, cuentaId, esInversion, huchas])

  if (cuentas.isLoading || categorias.isLoading || enHuchas.isLoading)
    return <p style={{ color: 'var(--tx2)' }}>Cargando…</p>
  const error = cuentas.error ?? categorias.error
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>
  if (!cuenta) return <p style={{ color: 'var(--tx2)' }}>Cuenta no encontrada.</p>

  const visibles = (lectura?.movimientos ?? []).filter((m) => !desde || m.fecha >= desde)
  const elegidos = visibles.filter((m) => destinos[m.linea])
  // Una línea de hucha mueve dinero dentro de la cuenta: no cambia su saldo.
  const deHucha = (m: MovimientoLeido) => destinos[m.linea].startsWith('huc:')
  const sumar = (l: MovimientoLeido[]) => l.reduce((total, m) => total + Number(m.importe), 0)
  const saldoFinal = Number(cuenta.saldo) + sumar(elegidos.filter((m) => !deHucha(m)))
  const aHuchas = -sumar(elegidos.filter(deHucha))
  const solas = elegidos.filter((m) => reconocidas[m.linea]?.segura && destinos[m.linea] === `huc:${reconocidas[m.linea].huchaId}`).length
  const ocupado = leer.isPending || importar.isPending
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
    setDestinos({})
    try {
      const leida = await leer.mutateAsync(archivo)
      setLectura(leida)
      // Las huchas que se reconocen seguro salen ya elegidas. Las categorías, nunca.
      setDestinos(
        Object.fromEntries(
          Object.entries(reconocerHuchas(leida.movimientos, huchas))
            .filter(([, r]) => r.segura)
            .map(([linea, r]) => [linea, `huc:${r.huchaId}`]),
        ),
      )
    } catch (err) {
      input.value = ''
      notifyError(err)
    }
  }

  async function guardar() {
    const guardadas = new Set(elegidos.map((m) => m.linea))
    try {
      const { importados } = await importar.mutateAsync(
        elegidos.map((m: MovimientoLeido) => {
          const destino = destinos[m.linea]
          return {
            fecha: m.fecha,
            importe: m.importe,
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
      setLectura((l) => l && { ...l, movimientos: l.movimientos.filter((m) => !guardadas.has(m.linea)) })
      setDestinos({})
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
                <strong>{elegidos.length}</strong> de {visibles.length} con destino
              </div>
              {solas > 0 && <div>{solas} {solas === 1 ? 'hucha reconocida' : 'huchas reconocidas'} por su nombre. Revísalas antes de importar.</div>}
            </div>
            <button
              type="button"
              className={mov.btn}
              onClick={guardar}
              disabled={ocupado || elegidos.length === 0}
            >
              {importar.isPending ? 'Importando…' : `Importar ${elegidos.length}`}
            </button>
          </div>
          <p className={mov.hint} style={{ marginBottom: 12 }}>
            Deja fuera lo anterior al saldo inicial de la cuenta: ya está contado en él. El saldo
            resultante debería coincidir con el de tu banco.
            {huchas.length > 0 && ' Lo que va o viene de una hucha se asigna a ella y no cambia el saldo. Si el mismo traspaso sale dos veces, elige solo la línea de la cuenta.'}
          </p>

          {visibles.length === 0 ? (
            <p className={mov.empty}>No quedan movimientos por importar.</p>
          ) : (
            <table className={`${mov.movTable} ${s.tabla}`}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Descripción</th>
                  <th>Importe</th>
                  <th className={s.asignarCol}>Destino</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => {
                  const entra = m.importe > 0
                  const r = reconocidas[m.linea]
                  const hucha = r && huchas.find((h) => h.id === r.huchaId)
                  return (
                    <tr key={m.linea}>
                      <td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{m.fecha}</td>
                      <td data-label="Descripción">
                        <span>
                          {m.descripcion || '—'}
                          {m.posibleRepetido && <span className={s.repetido}>Posible repetido</span>}
                          {r?.segura && destinos[m.linea] === `huc:${r.huchaId}` && <span className={s.reconocida}>Hucha reconocida</span>}
                          {hucha && !destinos[m.linea] && (
                            <button
                              type="button"
                              className={s.ofrecida}
                              disabled={importar.isPending}
                              onClick={() => setDestinos((d) => ({ ...d, [m.linea]: `huc:${hucha.id}` }))}
                            >
                              {r.doble ? 'Sale dos veces. ' : ''}¿{entra ? 'De' : 'A'} la hucha {hucha.nombre}?
                            </button>
                          )}
                        </span>
                      </td>
                      <td
                        data-label="Importe"
                        className={mov.amount}
                        style={{ color: entra ? 'var(--up)' : 'var(--down)' }}
                      >
                        {entra ? '+' : '−'}
                        {formatEur(Math.abs(m.importe))}
                      </td>
                      <td data-label="Destino">
                        <Select
                          className={s.asignar}
                          value={destinos[m.linea] ?? ''}
                          options={entra ? opciones.entra : opciones.sale}
                          onChange={(v) => setDestinos((d) => ({ ...d, [m.linea]: v }))}
                          disabled={importar.isPending}
                          ariaLabel={`Destino de ${m.descripcion || m.fecha}`}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
