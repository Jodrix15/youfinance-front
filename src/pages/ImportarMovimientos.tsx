import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import CrearHuchasModal from '@/components/importar/CrearHuchasModal'
import LineasArchivo from '@/components/importar/LineasArchivo'
import Select from '@/components/ui/Select'
import { useCategorias, useCuentas, useHuchas } from '@/hooks/useFinance'
import { apiErrorMessage } from '@/lib/api'
import { formatEur } from '@/lib/format'
import {
  claveRecordar, crearVistas, destinoDe, huchasQueFaltan, idDe, importeReal, transferenciasEntre,
  type Archivo, type CuentaDeImportar, type Destino, type Elecciones, type Entre, type Prevista, type Vista,
} from '@/lib/importacion'
import { importacionApi, type CuentaImportar } from '@/lib/importarCsv'
import { notifyError, notifyOk } from '@/lib/notify'
import { claveDeTexto } from '@/lib/reconocerTraspasos'
import mov from './Movimientos.module.css'
import s from './ImportarMovimientos.module.css'

const NADA: Elecciones = { elegidos: {}, emparejadas: {}, recordar: {} }
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const sin = <T,>(o: Record<string, T>, sobra: (k: string) => boolean) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !sobra(k))) as Record<string, T>

/** Uno o varios CSV, cada uno con su cuenta, revisados juntos. No se guarda nada hasta importar. */
export default function ImportarMovimientos() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const cuentas = useCuentas()
  const categorias = useCategorias()
  const enHuchas = useHuchas()

  const [archivos, setArchivos] = useState<Archivo[]>([])
  const [elecciones, setElecciones] = useState<Elecciones>(NADA)
  /** Lo que ha dicho de cada transferencia propuesta: true = lo es, false = no lo es. */
  const [decididas, setDecididas] = useState<Record<string, boolean>>({})
  const [viendo, setViendo] = useState<number | null>(null)
  const [huchasDe, setHuchasDe] = useState<number | null>(null)
  const ultimoId = useRef(0)

  const importar = useMutation({
    mutationFn: importacionApi.importar,
    // Cambia saldos, huchas, históricos y todos los agregados: se refresca todo.
    onSuccess: () => qc.invalidateQueries(),
  })
  const olvidar = useMutation({
    mutationFn: (r: { cuentaId: number; id: number }) => importacionApi.olvidar(r.cuentaId, r.id),
    onSuccess: (_, { id }) =>
      setArchivos((l) => l.map((a) => a.lectura
        ? { ...a, lectura: { ...a.lectura, movimientos: a.lectura.movimientos.map((m) => (m.recordada?.id === id ? { ...m, recordada: null } : m)) } }
        : a)),
    onError: (err) => notifyError(err),
  })

  const deImportar = useMemo<CuentaDeImportar[]>(
    () =>
      (cuentas.data ?? []).filter((c) => !c.cerradaEl).map((c) => {
        const suyas = (enHuchas.data?.huchas ?? []).filter((h) => h.cuentaId === c.id && !h.archivadaEl)
        const fondos = enHuchas.data?.cuentas.find((x) => x.id === c.id)
        return {
          id: c.id,
          nombre: c.nombreCuenta,
          saldo: Number(c.saldo),
          inversion: c.tipo === 'INVERSION',
          huchas: fondos && !suyas.some((h) => h.todaLaCuenta)
            ? { existentes: suyas.map((h) => ({ id: h.id, nombre: h.nombre })), libre: Number(fondos.libre), enHuchas: Number(fondos.enHuchas) }
            : null,
        }
      }),
    [cuentas.data, enHuchas.data],
  )
  const vistas = useMemo(() => crearVistas(archivos, deImportar), [archivos, deImportar])
  const entre = useMemo(
    () => transferenciasEntre(vistas, new Set(Object.keys(decididas).filter((k) => decididas[k] === false))),
    [vistas, decididas],
  )

  if (cuentas.isLoading || categorias.isLoading || enHuchas.isLoading)
    return <p style={{ color: 'var(--tx2)' }}>Cargando…</p>
  const error = cuentas.error ?? categorias.error
  if (error) return <p style={{ color: 'var(--down)' }}>{apiErrorMessage(error)}</p>

  const ocupado = importar.isPending || olvidar.isPending || archivos.some((a) => a.leyendo)
  const confirmada = (t: Entre) => decididas[t.clave] ?? t.segura
  const confirmadas = entre.filter(confirmada)
  const enTransferencia = new Set(entre.flatMap((t) => [t.sale.l.clave, t.entra.l.clave]))
  const sueltas = (v: Vista) => v.lineas.filter((l) => !enTransferencia.has(l.clave))
  const listas = vistas.flatMap((v) =>
    sueltas(v).flatMap((l) => {
      const destino = destinoDe(v, l, elecciones)
      return destino ? [{ v, l, destino }] : []
    }))
  const porConfirmar = entre.length - confirmadas.length
  const total = listas.length + confirmadas.length
  const posibles = vistas.reduce((n, v) => n + sueltas(v).length, 0) + entre.length
  const actual = vistas.find((v) => v.archivo.id === viendo) ?? vistas[0]
  const usadas = new Set(listas.filter((x) => x.destino.startsWith('huc:')).map((x) => idDe(x.destino)))

  // ── Cómo queda cada cuenta ──────────────────────────────────────────────────
  const cambio = new Map<number, number>()
  const aHuchas = new Map<number, number>()
  const sumar = (mapa: Map<number, number>, id: number, n: number) => mapa.set(id, (mapa.get(id) ?? 0) + n)
  for (const { v, l, destino } of listas) {
    const n = importeReal(l)
    // Una línea de hucha mueve dinero dentro de la cuenta: no cambia su saldo.
    if (destino.startsWith('huc:')) sumar(aHuchas, v.cuenta.id, -n)
    else sumar(cambio, v.cuenta.id, n)
    // Si allí ya estaba apuntado, su saldo ya lo contaba.
    if (destino.startsWith('cta:') && !elecciones.emparejadas[l.clave]) sumar(cambio, idDe(destino), -n)
  }
  for (const { sale, entra } of confirmadas) {
    sumar(cambio, sale.v.cuenta.id, Number(sale.l.m.importe))
    sumar(cambio, entra.v.cuenta.id, Number(entra.l.m.importe))
  }
  for (const v of new Map(vistas.map((x) => [x.cuenta.id, x])).values())
    for (const p of v.previstas) if (usadas.has(p.id)) sumar(aHuchas, v.cuenta.id, p.guardado)

  const antesYDespues = (antes: number, mas: number) => (
    <span className={s.saldo} style={{ color: antes + mas < 0 ? 'var(--down)' : undefined }}>
      <strong>{formatEur(antes + mas)}</strong>
      <small>{Math.abs(mas) < 0.005 ? 'sin cambios' : `antes, ${formatEur(antes)}`}</small>
    </span>
  )

  // ── Archivos ────────────────────────────────────────────────────────────────
  const cambiar = (id: number, mas: Partial<Archivo>) => setArchivos((l) => l.map((a) => (a.id === id ? { ...a, ...mas } : a)))

  async function leer(id: number, file: File, cuentaId: number) {
    cambiar(id, { cuentaId, leyendo: true, lectura: null, error: '' })
    try {
      cambiar(id, { lectura: await importacionApi.leer(cuentaId, file), leyendo: false })
    } catch (err) {
      cambiar(id, { leyendo: false, error: apiErrorMessage(err) })
    }
  }
  /** Lo que dependía de la cuenta anterior ya no vale; las categorías, sí. */
  function soltar(id: number, tambienCategorias: boolean) {
    const suya = (k: string) => k.startsWith(`${id}:`) || k.includes(`>${id}:`)
    setElecciones((e) => ({
      ...e,
      elegidos: sin(e.elegidos, (k) => suya(k) && (tambienCategorias || !e.elegidos[k].startsWith('cat:'))),
      emparejadas: sin(e.emparejadas, suya),
    }))
    setDecididas((d) => sin(d, suya))
  }
  function ponerCuenta(a: Archivo, cuentaId: number) {
    if (cuentaId === a.cuentaId) return
    soltar(a.id, false)
    void leer(a.id, a.file, cuentaId)
  }
  function quitar(a: Archivo) {
    soltar(a.id, true)
    setArchivos((l) => l.filter((x) => x.id !== a.id))
  }
  function anadir(ev: ChangeEvent<HTMLInputElement>) {
    const elegidos = [...(ev.target.files ?? [])]
    ev.target.value = ''
    const grandes = elegidos.filter((f) => f.size > 1024 * 1024)
    if (grandes.length) notifyError(`${grandes.map((f) => f.name).join(', ')}: pesa más de 1 MB. Divídelo por fechas.`)
    const nuevos = elegidos.filter((f) => !grandes.includes(f)).map((file) => ({
      id: ++ultimoId.current, file, cuentaId: null, desde: '', lectura: null, leyendo: false, error: '', previstas: [],
    }))
    setArchivos((l) => [...l, ...nuevos])
    // Viniendo de una cuenta, un solo archivo es de ella.
    const deLaCuenta = deImportar.find((c) => c.id === Number(params.get('cuenta')))
    if (deLaCuenta && archivos.length === 0 && nuevos.length === 1) void leer(nuevos[0].id, nuevos[0].file, deLaCuenta.id)
  }

  // ── Elecciones ──────────────────────────────────────────────────────────────
  const elegir = (nuevos: Record<string, Destino>) =>
    setElecciones((e) => ({
      ...e,
      elegidos: { ...e.elegidos, ...nuevos },
      emparejadas: sin(e.emparejadas, (k) => k in nuevos && nuevos[k] !== `cta:${e.emparejadas[k].cuentaId}`),
    }))

  function preverHuchas(v: Vista, nuevas: { nombre: string; guardado: number }[]) {
    // De esta cuenta solo queda lo que dice la ventana, venga del archivo que venga.
    const previstas: Prevista[] = nuevas.map((n) => ({ ...n, id: -++ultimoId.current }))
    setElecciones((e) => ({ ...e, elegidos: sin(e.elegidos, (k) => e.elegidos[k].startsWith('huc:-')) }))
    setArchivos((l) => l.map((a) => (a.id === v.archivo.id ? { ...a, previstas } : a.cuentaId === v.cuenta.id ? { ...a, previstas: [] } : a)))
  }

  async function guardar() {
    const cuerpo = new Map<number, CuentaImportar>()
    const de = (v: Vista) => {
      const c = cuerpo.get(v.cuenta.id) ?? {
        cuentaId: v.cuenta.id,
        huchasNuevas: v.previstas.filter((p) => usadas.has(p.id)).map(({ nombre, guardado }) => ({ nombre, guardado })),
        movimientos: [],
      }
      cuerpo.set(v.cuenta.id, c)
      return c.movimientos
    }
    for (const { v, l, destino } of listas) {
      const id = idDe(destino)
      const pareja = elecciones.emparejadas[l.clave]
      de(v).push({
        fecha: l.m.fecha,
        importe: importeReal(l),
        descripcion: l.m.descripcion || undefined,
        ...(destino.startsWith('cat:')
          ? { categoriaId: id }
          : destino.startsWith('huc:')
            ? id < 0 ? { huchaNueva: v.previstas.find((p) => p.id === id)!.nombre } : { huchaId: id }
            : {
                otraCuentaId: id,
                ...(pareja && { parejaId: pareja.movimientoId }),
                ...(elecciones.recordar[claveRecordar(v, l)] === id && { recordar: true }),
              }),
      })
    }
    // Una sola línea por transferencia: crea las dos mitades.
    for (const { sale, entra } of confirmadas)
      de(sale.v).push({
        fecha: sale.l.m.fecha,
        importe: Number(sale.l.m.importe),
        descripcion: sale.l.m.descripcion || undefined,
        otraCuentaId: entra.v.cuenta.id,
      })
    try {
      const { importados } = await importar.mutateAsync([...cuerpo.values()])
      notifyOk(importados === 1 ? '1 movimiento importado' : `${importados} movimientos importados`)
      // Quedan en pantalla los que faltan, para seguir por tandas. Las mitades apartadas se van
      // con ellas: si no, volverían a salir como nuevas.
      const hechas = new Set([
        ...listas.map((x) => x.l.clave),
        ...confirmadas.flatMap((t) => [t.sale.l.clave, t.entra.l.clave]),
        ...vistas.flatMap((v) => v.fuera.map((m) => `${v.archivo.id}:${m.linea}`)),
      ])
      const gastadas = new Set(Object.values(elecciones.emparejadas).map((p) => p.movimientoId))
      setArchivos((l) => l.map((a) => a.lectura
        ? {
            ...a,
            previstas: [],
            lectura: {
              ...a.lectura,
              movimientos: a.lectura.movimientos
                .filter((m) => !hechas.has(`${a.id}:${m.linea}`))
                .map((m) => ({ ...m, parejas: m.parejas.filter((p) => !gastadas.has(p.movimientoId)) })),
            },
          }
        : a))
      setElecciones(NADA)
      setDecididas({})
    } catch (err) {
      notifyError(err)
    }
  }

  // Un aviso por cuenta, aunque tenga dos archivos.
  const deHuchas = [...new Map(vistas.map((v) => [v.cuenta.id, v])).values()].flatMap((v) => {
    const suyas = vistas.filter((x) => x.cuenta.id === v.cuenta.id)
    const faltan = [...new Map(suyas.flatMap(huchasQueFaltan).map((h) => [claveDeTexto(h.nombre), h])).values()]
    return faltan.length || v.previstas.length ? [{ v, faltan }] : []
  })
  const editando = deHuchas.find((h) => h.v.cuenta.id === huchasDe)

  return (
    <div>
      <div className={mov.header} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1>Importar movimientos</h1>
          <p>Sube los CSV de todas tus cuentas a la vez y revísalos juntos</p>
        </div>
        <button type="button" className={mov.btnGhost} onClick={() => navigate('/movimientos')}>← Movimientos</button>
      </div>

      <div className={`card ${mov.cardBlock}`}>
        <div className={s.bar}>
          <div className="sec-title" style={{ marginBottom: 0 }}>Archivos CSV</div>
          <label className={`${mov.btnGhost} ${s.subir}`} data-ocupado={importar.isPending || undefined}>
            + Añadir archivos
            <input type="file" accept=".csv,.txt,text/csv" multiple aria-label="Archivos CSV" onChange={anadir} disabled={importar.isPending} />
          </label>
        </div>
        {archivos.length === 0 ? (
          <p className={mov.hint}>
            Si subes a la vez los de dos cuentas, las transferencias entre ellas se reconocen solas. Nada se guarda hasta que lo confirmes.
          </p>
        ) : (
          <>
            <table className={`${mov.movTable} ${s.archivos}`}>
              <thead>
                <tr><th>Archivo</th><th>Cuenta</th><th>Importar desde</th><th>Saldo</th><th>En huchas</th><th aria-label="Quitar" /></tr>
              </thead>
              <tbody>
                {archivos.map((a) => {
                  const v = vistas.find((x) => x.archivo.id === a.id)
                  const avisos = a.lectura?.avisos ?? []
                  return (
                    <tr key={a.id}>
                      <td data-label="Archivo">
                        <span className={s.nombre}>
                          <strong>{a.file.name}</strong>
                          {a.error ? <small data-mal>{a.error}</small>
                            : <small>{a.leyendo ? 'Leyendo…' : v ? plural(v.lineas.length, 'movimiento', 'movimientos') : 'Elige de qué cuenta es'}</small>}
                          {avisos.length > 0 && (
                            <details>
                              <summary>{avisos.length === 1 ? '1 línea no se ha podido leer' : `${avisos.length} líneas no se han podido leer`}</summary>
                              <ul>{avisos.map((x) => <li key={x}>{x}</li>)}</ul>
                            </details>
                          )}
                        </span>
                      </td>
                      <td data-label="Cuenta">
                        <Select
                          className={s.asignar}
                          value={a.cuentaId == null ? '' : String(a.cuentaId)}
                          placeholder="Elige la cuenta"
                          options={deImportar.map((c) => ({ value: String(c.id), label: c.nombre }))}
                          onChange={(id) => ponerCuenta(a, Number(id))}
                          disabled={ocupado}
                          invalid={a.cuentaId == null}
                          ariaLabel={`Cuenta de ${a.file.name}`}
                        />
                      </td>
                      <td data-label="Importar desde">
                        <input
                          type="date"
                          className={s.fecha}
                          aria-label={`Importar ${a.file.name} desde`}
                          title="Deja fuera lo anterior al saldo inicial de la cuenta: ya está contado en él"
                          value={a.desde}
                          onChange={(ev) => cambiar(a.id, { desde: ev.target.value })}
                          disabled={ocupado}
                        />
                      </td>
                      <td data-label="Saldo">{v ? antesYDespues(v.cuenta.saldo, cambio.get(v.cuenta.id) ?? 0) : '—'}</td>
                      <td data-label="En huchas">
                        {v?.cuenta.huchas && v.huchas.length > 0 ? antesYDespues(v.cuenta.huchas.enHuchas, aHuchas.get(v.cuenta.id) ?? 0) : '—'}
                      </td>
                      <td>
                        <button type="button" className={s.quitarArchivo} aria-label={`Quitar ${a.file.name}`} title="Quitar" disabled={ocupado} onClick={() => quitar(a)}>×</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className={s.bar} style={{ marginTop: 14 }}>
              <p className={mov.hint} style={{ margin: 0, flex: '1 1 320px' }}>
                El saldo de cada cuenta debería quedar como el de tu banco. Si no cuadra, mira que el archivo esté en su cuenta. «Importar
                desde» deja fuera lo que ya contaba el saldo inicial.
              </p>
              <span className={s.resumen}><strong>{total}</strong> de {posibles} listos</span>
              <button type="button" className={mov.btn} onClick={guardar} disabled={ocupado || total === 0}>
                {importar.isPending ? 'Importando…' : `Importar ${total}`}
              </button>
            </div>
          </>
        )}
      </div>

      {deHuchas.map(({ v, faltan }) => (
        <div key={v.cuenta.id} className={`card ${mov.cardBlock} ${s.faltan}`} data-previstas={faltan.length === 0 || undefined} role="status">
          <div>
            {faltan.length > 0 && (
              <p>
                <strong>{v.cuenta.nombre}: {faltan.length === 1 ? 'hay una hucha que no tienes' : `hay ${faltan.length} huchas que no tienes`}.</strong>{' '}
                {faltan.map((h) => h.nombre).join(', ')}
              </p>
            )}
            {v.previstas.length > 0 && (
              <p>
                <strong>Al importar {v.previstas.length === 1 ? 'se creará' : 'se crearán'} en {v.cuenta.nombre}:</strong>{' '}
                {v.previstas.map((p) => `${p.nombre}${p.guardado ? ` (tenía ${formatEur(p.guardado)})` : ''}`).join(', ')}
              </p>
            )}
          </div>
          <button type="button" className={faltan.length ? mov.btn : mov.btnGhost} disabled={ocupado} onClick={() => setHuchasDe(v.cuenta.id)}>
            {faltan.length === 0 ? 'Cambiar' : faltan.length === 1 ? 'Crearla al importar' : `Crear las ${faltan.length} al importar`}
          </button>
        </div>
      ))}

      {entre.length > 0 && (
        <div className={`card ${mov.cardBlock}`}>
          <div className={s.bar}>
            <div className="sec-title" style={{ marginBottom: 0 }}>
              Transferencias entre tus cuentas <small className={s.cuantas}>{porConfirmar ? `${porConfirmar} por confirmar` : 'todas confirmadas'}</small>
            </div>
            {porConfirmar > 0 && (
              <button type="button" className={mov.btnGhost} disabled={ocupado} onClick={() => setDecididas((d) => ({ ...d, ...Object.fromEntries(entre.map((t) => [t.clave, true])) }))}>
                Confirmar todas
              </button>
            )}
          </div>
          <table className={`${mov.movTable} ${s.entre}`}>
            <thead><tr><th>Fecha</th><th>Transferencia</th><th>En los archivos</th><th>Importe</th><th aria-label="Confirmar" /></tr></thead>
            <tbody>
              {entre.map((t) => {
                const [a, b] = [t.sale, t.entra]
                const decidir = (si: boolean) => setDecididas((d) => ({ ...d, [t.clave]: si }))
                return (
                  <tr key={t.clave}>
                    <td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{a.l.m.fecha}</td>
                    <td data-label="Transferencia"><strong>{a.v.cuenta.nombre} → {b.v.cuenta.nombre}</strong></td>
                    <td data-label="En los archivos">
                      <span className={s.textos}>
                        <span>{a.l.m.descripcion || '—'}</span>
                        <span>{b.l.m.descripcion || '—'}{b.l.m.fecha !== a.l.m.fecha && ` · ${b.l.m.fecha}`}</span>
                      </span>
                    </td>
                    <td data-label="Importe" className={mov.amount}>{formatEur(Number(b.l.m.importe))}</td>
                    <td className={s.decidir}>
                      {confirmada(t) ? <span data-bien>✓ Confirmada</span>
                        : <button type="button" className={mov.btn} disabled={ocupado} onClick={() => decidir(true)}>Confirmar</button>}
                      <button type="button" className={s.quitar} disabled={ocupado} onClick={() => decidir(false)}>No lo es</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {actual && (
        <div className={`card ${mov.cardBlock}`}>
          <div className={s.bar} style={{ marginBottom: 12 }}>
            <div className="sec-title" style={{ marginBottom: 0 }}>Movimientos{vistas.length === 1 && ` de ${actual.cuenta.nombre}`}</div>
            {vistas.length > 1 && (
              <div className={s.elegirArchivo}>
                <Select
                  value={String(actual.archivo.id)}
                  options={vistas.map((v) => {
                    const faltan = sueltas(v).filter((l) => !l.m.posibleRepetido && destinoDe(v, l, elecciones) === '').length
                    const doble = vistas.some((x) => x !== v && x.cuenta.id === v.cuenta.id)
                    return {
                      value: String(v.archivo.id),
                      label: `${v.cuenta.nombre}${doble ? ` (${v.archivo.file.name})` : ''} · ${faltan ? `${faltan} sin categoría` : 'todo listo'}`,
                    }
                  })}
                  onChange={(id) => setViendo(Number(id))}
                  ariaLabel="Cuenta que se ve"
                />
              </div>
            )}
          </div>
          <LineasArchivo
            key={actual.archivo.id}
            vista={actual}
            lineas={sueltas(actual)}
            elecciones={elecciones}
            ocupado={ocupado}
            onElegir={elegir}
            onEmparejar={(clave, p) =>
              setElecciones((e) => ({
                ...e, elegidos: { ...e.elegidos, [clave]: `cta:${p.cuentaId}` }, emparejadas: { ...e.emparejadas, [clave]: p },
              }))}
            onRecordar={(clave, cuentaId) =>
              setElecciones((e) => ({
                ...e, recordar: cuentaId == null ? sin(e.recordar, (k) => k === clave) : { ...e.recordar, [clave]: cuentaId },
              }))}
            onOlvidar={(cuentaId, id) => olvidar.mutate({ cuentaId, id })}
          />
        </div>
      )}

      {editando && (
        <CrearHuchasModal
          cuenta={editando.v.cuenta.nombre}
          libre={editando.v.cuenta.huchas!.libre}
          huchas={[...editando.v.previstas, ...editando.faltan]}
          onGuardar={(nuevas) => preverHuchas(editando.v, nuevas)}
          onClose={() => setHuchasDe(null)}
        />
      )}
    </div>
  )
}
