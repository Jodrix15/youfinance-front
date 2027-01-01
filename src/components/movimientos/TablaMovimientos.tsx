import { Fragment } from 'react'
import IconButton from '@/components/ui/IconButton'
import IconoCategoria from '@/components/ui/IconoCategoria'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import { FAMILIAS } from '@/lib/familias'
import { formatEur } from '@/lib/format'
import type {
  CambiosMovimiento,
  CategoriaResponse,
  CuentaResponse,
  Movimiento,
  MovimientoDeHucha,
  OrigenIngreso,
  TotalDia,
} from '@/types/api'
import { CeldaFija, CeldaLista, CeldaTexto } from './celdas'
import { Importe, TituloDia, TotalDelDia } from './CabeceraDia'
import {
  categoriasPara,
  cuentasPara,
  enPrestamos,
  esDeInversion,
  esTransferencia,
  fechaCorta,
  juntar,
  textoHucha,
  textoPagoDe,
  type Orden,
} from './comun'
import s from './Movimientos.module.css'

const NUEVA = 'nueva:'

export interface AccionesFila {
  editar: (m: Movimiento, cambios: CambiosMovimiento, vista?: Partial<Movimiento>) => void
  /** Crea la categoría y se la pone al movimiento. */
  crearCategoria: (m: Movimiento, nombre: string, familia?: OrigenIngreso) => void
  borrar: (m: Movimiento) => void
  abrir: (m: Movimiento) => void
  marcar: (ms: Movimiento[], marcado: boolean) => void
}

interface Props extends AccionesFila {
  filas: Movimiento[]
  dias: Map<string, TotalDia>
  categorias: CategoriaResponse[]
  cuentas: CuentaResponse[]
  /** Se ven los de todas las cuentas. */
  todas: boolean
  orden: { campo: Orden; dir: 'asc' | 'desc' }
  onOrdenar: (campo: Orden) => void
  marcados: Set<number>
  /** El que está abierto en el panel. */
  abierto?: number
  /** En la ficha de una cuenta: sin la columna Cuenta. */
  enFicha?: boolean
  deHuchas?: MovimientoDeHucha[]
  onHucha?: (hucha: number, apunte: string) => void
}

export default function TablaMovimientos(p: Props) {
  const { filas, orden, marcados } = p
  const porDia = orden.campo === 'fechaTransaccion'
  const nMarcadas = filas.filter((m) => marcados.has(m.id)).length

  const cabecera = (campo: Orden, texto: string, clase?: string) => {
    const activa = orden.campo === campo
    return (
      <th
        scope="col"
        className={clase}
        aria-sort={activa ? (orden.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      >
        <button type="button" className={s.ordenar} onClick={() => p.onOrdenar(campo)}>
          {texto}
          <span aria-hidden="true">{activa ? (orden.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
        </button>
      </th>
    )
  }

  return (
    <table className={s.tabla} data-pordia={porDia || undefined}>
      <thead>
        <tr>
          <th className={s.colMarca}>
            <input
              type="checkbox"
              aria-label="Marcar todos los de esta página"
              checked={nMarcadas > 0 && nMarcadas === filas.length}
              ref={(el) => {
                if (el) el.indeterminate = nMarcadas > 0 && nMarcadas < filas.length
              }}
              onChange={(e) => p.marcar(filas, e.target.checked)}
            />
          </th>
          {cabecera('fechaTransaccion', 'Fecha', s.colFecha)}
          <th scope="col">Descripción</th>
          {cabecera('categoria.nombreCategoria', 'Categoría', s.colCategoria)}
          {!p.enFicha && cabecera('cuenta.nombreCuenta', 'Cuenta', s.colCuenta)}
          {cabecera('importe', 'Importe', s.colImporte)}
          <th className={s.colAcciones} aria-label="Acciones" />
        </tr>
      </thead>
      <tbody>
        {juntar(filas, p.deHuchas, orden.dir).map(({ fecha, m, h }, i, todos) => (
          <Fragment key={m ? m.id : `h${h!.id}`}>
            {porDia && (i === 0 || todos[i - 1].fecha !== fecha) && (
              <tr className={s.dia}>
                <th colSpan={p.enFicha ? 4 : 5} scope="rowgroup">
                  <TituloDia fecha={fecha} dia={p.dias.get(fecha)} />
                </th>
                <td className={s.colImporte}>
                  <TotalDelDia dia={p.dias.get(fecha)} />
                </td>
                <td />
              </tr>
            )}
            {m ? <Fila m={m} {...p} /> : <FilaHucha h={h!} onHucha={p.onHucha} />}
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}

/** Dinero que entra o sale de una hucha: no cambia el saldo ni se edita aquí. */
function FilaHucha({ h, onHucha }: { h: MovimientoDeHucha; onHucha: Props['onHucha'] }) {
  const texto = textoHucha(h)
  return (
    <tr className={s.deHucha} onClick={() => onHucha?.(h.huchaId, `m${h.id}`)}>
      <td className={s.colMarca} />
      <td className={s.colFecha}><span className={`${s.celda} ${s.fija} ${s.fecha}`}>{fechaCorta(h.fecha)}</span></td>
      <td><span className={`${s.celda} ${s.fija}`}><span className={s.corta}>{h.descripcion || texto}</span></span></td>
      <td><span className={`${s.celda} ${s.fija}`}><span className={s.corta}>{h.descripcion ? texto : 'No cambia el saldo'}</span></span></td>
      <td className={s.colImporte}><span className={`${s.celda} ${s.fija}`}>{formatEur(Math.abs(Number(h.importe)))}</span></td>
      <td className={s.colAcciones}>
        <button type="button" className="icon-btn" title="Ver la hucha" aria-label={`Ver la hucha ${h.huchaNombre}`}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708" />
          </svg>
        </button>
      </td>
    </tr>
  )
}

function Fila({ m, ...p }: { m: Movimiento } & Props) {
  const nombre = m.descripcion || m.categoriaNombre || 'el movimiento'
  const transferencia = esTransferencia(m)
  const deInversion = esDeInversion(m)
  const importe = String(Math.abs(Number(m.importe)))
  const prestado = enPrestamos(m)
  const abrir = () => p.abrir(m)

  return (
    <tr data-marcada={p.marcados.has(m.id) || undefined} data-abierta={p.abierto === m.id || undefined}>
      <td className={s.colMarca}>
        <input
          type="checkbox"
          aria-label={`Marcar ${nombre}`}
          checked={p.marcados.has(m.id)}
          onChange={(e) => p.marcar([m], e.target.checked)}
        />
      </td>
      <td className={s.colFecha}>
        <CeldaTexto
          etiqueta={`Fecha de ${nombre}`}
          tipo="date"
          valor={m.fechaTransaccion ?? ''}
          className={s.fecha}
          // Al teclear el año a medias el navegador da fechas como 0002-01-01.
          valido={(v) => v >= '1900'}
          onGuardar={(fecha) => p.editar(m, { fecha })}
        >
          {fechaCorta(m.fechaTransaccion)}
        </CeldaTexto>
      </td>
      <td>
        <CeldaTexto
          etiqueta={`Descripción de ${nombre}`}
          tipo="text"
          valor={m.descripcion ?? ''}
          onGuardar={(descripcion) => p.editar(m, { descripcion }, { descripcion })}
        >
          {prestado ? (
            <span className={s.conEtiqueta}>
              <span className={s.corta}>{m.descripcion}</span>
              <small className={s.etiquetaPrestamo}>{prestado.etiqueta}</small>
            </span>
          ) : m.descripcion ? <span className={s.corta}>{m.descripcion}</span> : <span className={s.vacio}>Añadir</span>}
          {m.huchaNombre && <span className={s.conHucha} title={`Pagado con la hucha ${m.huchaNombre}`}>con {m.huchaNombre}</span>}
          {m.pagoDe && (
            <span className={s.pagoDe} role="img" title={textoPagoDe(m.pagoDe)} aria-label={textoPagoDe(m.pagoDe)}>
              ↻
            </span>
          )}
        </CeldaTexto>
      </td>
      <td>
        {transferencia && p.enFicha ? (
          <OtraCuenta m={m} {...p} />
        ) : transferencia ? (
          <span className={`${s.etiqueta} ${s.etiquetaTransferencia}`} title="Una transferencia no lleva categoría">
            Transferencia
          </span>
        ) : deInversion ? (
          <CeldaFija motivo="Es una aportación o venta de una posición: se cambia en el detalle" onClick={abrir}>
            <span className={`${s.etiqueta} ${s.etiquetaInversion}`}>{m.categoriaNombre ?? 'Inversión'}</span>
          </CeldaFija>
        ) : (
          <CeldaCategoria m={m} nombre={nombre} {...p} />
        )}
      </td>
      {!p.enFicha && (
      <td>
        {transferencia ? (
          <CuentasTransferencia m={m} {...p} />
        ) : deInversion ? (
          <CeldaFija motivo="Una aportación o venta no se cambia de cuenta" onClick={abrir}>
            <span className={s.corta}>{m.cuentaNombre}</span>
          </CeldaFija>
        ) : (
          <CeldaLista
            etiqueta={`Cuenta de ${nombre}`}
            valor={String(m.cuentaId)}
            opciones={cuentasPara(m, p.cuentas).map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
            onElegir={(v) => cambiarCuenta(p, m, Number(v))}
          >
            <span className={s.corta}>{m.cuentaNombre}</span>
          </CeldaLista>
        )}
      </td>
      )}
      <td className={s.colImporte}>
        {deInversion ? (
          <CeldaFija motivo="Es una aportación o venta de una posición: se cambia en el detalle" onClick={abrir}>
            <Importe importe={m.importe} neutro={false} />
          </CeldaFija>
        ) : (
          <CeldaTexto
            etiqueta={`Importe de ${nombre}`}
            tipo="number"
            valor={importe}
            valido={(v) => Number(v) > 0}
            onGuardar={(v) => {
              if (Number(v) === Number(importe)) return
              p.editar(m, { importe: Number(v) }, { importe: Number(m.importe) < 0 ? -Number(v) : Number(v) })
            }}
          >
            <Importe importe={m.importe} neutro={transferencia && p.todas} nota={prestado?.nota} />
          </CeldaTexto>
        )}
      </td>
      <td className={s.colAcciones}>
        <IconButton icon="delete" danger label={`Eliminar ${nombre}`} onClick={() => p.borrar(m)} />
        <button
          type="button"
          className="icon-btn"
          title="Ver el detalle"
          aria-label={`Ver el detalle de ${nombre}`}
          aria-expanded={p.abierto === m.id}
          onClick={abrir}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708" />
          </svg>
        </button>
      </td>
    </tr>
  )
}

function cambiarCuenta(p: Props, m: Movimiento, cuentaId: number) {
  const cuentaNombre = p.cuentas.find((c) => c.id === cuentaId)?.nombreCuenta ?? m.cuentaNombre
  p.editar(m, { cuentaId }, { cuentaId, cuentaNombre })
}

function CeldaCategoria({ m, nombre, ...p }: { m: Movimiento; nombre: string } & Props) {
  const opciones = categoriasPara(m, p.categorias, p.cuentas)
  const actual = p.categorias.find((c) => c.id === m.categoriaId)
  const enInversion = p.cuentas.find((c) => c.id === m.cuentaId)?.tipo === 'INVERSION'
  // Un préstamo entero o su devolución no suman en ninguna categoría.
  const sinCategoria = enPrestamos(m)?.categoria

  // «Crear…» solo si no existe ya. Un ingreso nuevo necesita familia, salvo en una
  // cuenta de inversión, donde siempre es la de Inversión.
  function crear(texto: string) {
    const igual = (c: CategoriaResponse) =>
      c.tipo === m.tipoMovimiento && c.nombre.toLowerCase() === texto.toLowerCase()
    if (!texto || p.categorias.some(igual)) return []
    if (m.tipoMovimiento !== 'INGRESO') return [{ value: NUEVA, label: `＋ Crear «${texto}»` }]
    return FAMILIAS.filter((f) => !enInversion || f.value === 'INVERSION').map((f) => ({
      value: NUEVA + f.value,
      label: `＋ Crear «${texto}» · ${f.label}`,
    }))
  }

  return (
    <CeldaLista
      etiqueta={`Categoría de ${nombre}`}
      valor={String(m.categoriaId ?? '')}
      opciones={opcionesCategoria(opciones, (c) => String(c.id), (c) => c.nombre)}
      pie={crear}
      onElegir={(v, texto) => {
        if (v.startsWith(NUEVA)) {
          p.crearCategoria(m, texto, (v.slice(NUEVA.length) || undefined) as OrigenIngreso | undefined)
          return
        }
        const elegida = opciones.find((c) => String(c.id) === v)
        if (elegida)
          p.editar(m, { categoriaId: elegida.id }, { categoriaId: elegida.id, categoriaNombre: elegida.nombre })
      }}
    >
      {!sinCategoria && <IconoCategoria icono={actual?.icono} color={actual?.color} punto={s.punto} />}
      <span className={s.corta}>{sinCategoria ?? m.categoriaNombre ?? '—'}</span>
    </CeldaLista>
  )
}

/** En la ficha de una cuenta solo hace falta decir cuál es la otra. */
function OtraCuenta({ m, ...p }: { m: Movimiento } & Props) {
  const sale = Number(m.importe) < 0
  return (
    <div className={s.traspaso} title="Transferencia entre tus cuentas">
      <span className={`${s.etiqueta} ${s.etiquetaTransferencia}`}>{sale ? 'Transf. a' : 'Transf. de'}</span>
      <CeldaLista
        etiqueta={sale ? 'Cuenta de destino' : 'Cuenta de origen'}
        valor={String(m.cuentaContrapartidaId ?? '')}
        opciones={p.cuentas
          .filter((c) => c.id !== m.cuentaId && (!c.cerradaEl || c.id === m.cuentaContrapartidaId))
          .map((c) => ({ value: String(c.id), label: c.nombreCuenta }))}
        onElegir={(v) => {
          const cuenta = p.cuentas.find((c) => String(c.id) === v)
          if (cuenta)
            p.editar(m, { otraCuentaId: cuenta.id }, { cuentaContrapartidaId: cuenta.id, cuentaContrapartidaNombre: cuenta.nombreCuenta })
        }}
      >
        <span className={s.corta}>{m.cuentaContrapartidaNombre ?? 'otra cuenta'}</span>
      </CeldaLista>
    </div>
  )
}

/** Las dos cuentas, en el sentido del dinero. Cada una se cambia por separado. */
function CuentasTransferencia({ m, ...p }: { m: Movimiento } & Props) {
  const sale = Number(m.importe) < 0
  const opciones = (menos: number | null) =>
    p.cuentas
      .filter((c) => c.id !== menos && (!c.cerradaEl || c.id === m.cuentaId || c.id === m.cuentaContrapartidaId))
      .map((c) => ({ value: String(c.id), label: c.nombreCuenta }))

  const propia = (
    <CeldaLista
      etiqueta={sale ? 'Cuenta de origen' : 'Cuenta de destino'}
      valor={String(m.cuentaId)}
      opciones={opciones(m.cuentaContrapartidaId)}
      onElegir={(v) => cambiarCuenta(p, m, Number(v))}
    >
      <span className={s.corta}>{m.cuentaNombre}</span>
    </CeldaLista>
  )
  const otra = (
    <CeldaLista
      etiqueta={sale ? 'Cuenta de destino' : 'Cuenta de origen'}
      valor={String(m.cuentaContrapartidaId ?? '')}
      opciones={opciones(m.cuentaId)}
      onElegir={(v) => {
        const cuenta = p.cuentas.find((c) => String(c.id) === v)
        if (cuenta)
          p.editar(
            m,
            { otraCuentaId: cuenta.id },
            { cuentaContrapartidaId: cuenta.id, cuentaContrapartidaNombre: cuenta.nombreCuenta },
          )
      }}
    >
      <span className={s.corta}>{m.cuentaContrapartidaNombre ?? 'otra cuenta'}</span>
    </CeldaLista>
  )
  return (
    <div className={s.traspaso}>
      {sale ? propia : otra}
      <span aria-label="a">→</span>
      {sale ? otra : propia}
    </div>
  )
}
