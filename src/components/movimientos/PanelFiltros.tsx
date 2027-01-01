import { useState, type ReactNode } from 'react'
import IconoCategoria from '@/components/ui/IconoCategoria'
import { opcionesCategoria } from '@/lib/opcionesCategoria'
import { sinAcentos } from '@/lib/texto'
import type { CategoriaResponse, CuentaResponse, TipoMovimiento } from '@/types/api'
import { SIN_FILTROS, TIPO_PLURAL, TODOS_LOS_TIPOS, type Filtros } from './filtros'
import s from './Filtros.module.css'

interface Opcion {
  value: string
  label: string
  grupo?: string
  icono?: ReactNode
}

interface Props {
  filtros: Filtros
  categorias: CategoriaResponse[]
  cuentas: CuentaResponse[]
  /** En la ficha de una cuenta no se elige cuenta. */
  sinCuentas?: boolean
  onAplicar: (f: Filtros) => void
  onCancelar: () => void
}

const SECCIONES = ['Categorías', 'Cuentas', 'Tipo', 'Importe'] as const

/** Se eligen todos los que se quieran y se aplican de una vez. */
export default function PanelFiltros({ filtros, categorias, cuentas, sinCuentas, onAplicar, onCancelar }: Props) {
  const [b, setB] = useState(filtros)
  const [seccion, setSeccion] = useState<(typeof SECCIONES)[number]>('Categorías')

  // Una categoría de gasto no pega con «Ingresos»: solo salen las de los tipos elegidos.
  const pega = (c: CategoriaResponse, tipos: TipoMovimiento[]) => tipos.length === 0 || tipos.includes(c.tipo)
  const deCategorias = TODOS_LOS_TIPOS.flatMap((t) =>
    opcionesCategoria(
      categorias.filter((c) => c.tipo === t && pega(c, b.tipos)),
      (c) => String(c.id),
      (c) => c.nombre,
      TIPO_PLURAL[t],
    ).map((o) => ({ ...o, icono: <IconoCategoria icono={o.icono} color={o.color} punto={s.punto} /> })),
  )
  const grupoCuenta = (c: CuentaResponse) =>
    c.cerradaEl ? 'Cerradas' : c.tipo === 'INVERSION' ? 'De inversión' : 'Corrientes'
  const deCuentas = ['Corrientes', 'De inversión', 'Cerradas'].flatMap((grupo) =>
    cuentas
      .filter((c) => grupoCuenta(c) === grupo)
      .map((c) => ({ value: String(c.id), label: c.nombreCuenta, grupo })),
  )

  const cuantos = {
    'Categorías': b.categorias.length,
    Cuentas: b.cuentas.length,
    Tipo: b.tipos.length,
    Importe: b.min || b.max ? 1 : 0,
  }

  function aplicar() {
    // Al revés se entiende igual.
    const alReves = b.min !== '' && b.max !== '' && Number(b.min) > Number(b.max)
    onAplicar(alReves ? { ...b, min: b.max, max: b.min } : b)
  }

  return (
    <form
      className={s.panel}
      onSubmit={(e) => {
        e.preventDefault()
        aplicar()
      }}
    >
      <div className={s.secciones} role="tablist" aria-label="Qué filtrar">
        {SECCIONES.filter((n) => !(sinCuentas && n === 'Cuentas')).map((n) => (
          <button key={n} type="button" role="tab" aria-selected={n === seccion} onClick={() => setSeccion(n)}>
            {n}
            {cuantos[n] > 0 && <span className={s.cuenta}>{cuantos[n]}</span>}
          </button>
        ))}
      </div>

      <div className={s.contenido} role="tabpanel" aria-label={seccion}>
        {seccion === 'Categorías' && (
          <Casillas
            key="categorias"
            buscar="Buscar categoría…"
            opciones={deCategorias}
            elegidas={b.categorias.map(String)}
            onCambiar={(v) => setB({ ...b, categorias: v.map(Number) })}
          />
        )}
        {seccion === 'Cuentas' && (
          <Casillas
            key="cuentas"
            buscar={cuentas.length > 8 ? 'Buscar cuenta…' : undefined}
            opciones={deCuentas}
            elegidas={b.cuentas.map(String)}
            onCambiar={(v) => setB({ ...b, cuentas: v.map(Number) })}
          />
        )}
        {seccion === 'Tipo' && (
          <Casillas
            key="tipo"
            opciones={TODOS_LOS_TIPOS.map((t) => ({ value: t, label: TIPO_PLURAL[t] }))}
            elegidas={b.tipos}
            onCambiar={(v) => {
              const tipos = v as TipoMovimiento[]
              const quedan = categorias.filter((c) => b.categorias.includes(c.id) && pega(c, tipos))
              setB({ ...b, tipos, categorias: quedan.map((c) => c.id) })
            }}
          />
        )}
        {seccion === 'Importe' && (
          <div className={s.importes}>
            {(['min', 'max'] as const).map((k) => (
              <label key={k}>
                {k === 'min' ? 'Desde' : 'Hasta'}
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0,00"
                  value={b[k]}
                  onChange={(e) => setB({ ...b, [k]: e.target.value })}
                />
              </label>
            ))}
            <p>Sin signo: vale para gastos e ingresos.</p>
          </div>
        )}
      </div>

      <div className={s.pie}>
        <button type="button" className={s.enlace} onClick={() => setB(SIN_FILTROS)}>
          Vaciar
        </button>
        <button type="button" className="btn-ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className={s.aplicar}>
          Aplicar
        </button>
      </div>
    </form>
  )
}

interface CasillasProps {
  opciones: Opcion[]
  elegidas: string[]
  onCambiar: (v: string[]) => void
  /** Texto del buscador; sin él no hay. */
  buscar?: string
}

/** Lista de casillas por grupos. La del grupo marca o quita todas las suyas a la vista. */
function Casillas({ opciones, elegidas, onCambiar, buscar }: CasillasProps) {
  const [texto, setTexto] = useState('')
  const t = sinAcentos(texto)
  const vistas = opciones.filter((o) => sinAcentos(o.label).includes(t))
  const grupos = [...new Set(vistas.map((o) => o.grupo))]
  const cambiar = (valores: string[], marcar: boolean) =>
    onCambiar(marcar ? [...new Set([...elegidas, ...valores])] : elegidas.filter((v) => !valores.includes(v)))

  return (
    <>
      {buscar && (
        <input
          type="text"
          className={s.buscar}
          placeholder={buscar}
          aria-label={buscar.replace('…', '')}
          autoComplete="off"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          // Enter aquí marca lo primero que sale, sin aplicar todavía.
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (t && vistas[0]) {
              cambiar([vistas[0].value], !elegidas.includes(vistas[0].value))
              setTexto('')
            }
          }}
        />
      )}
      <div className={s.casillas}>
        {vistas.length === 0 && <p className={s.nada}>{t ? `Nada con «${texto.trim()}»` : 'No hay nada que elegir.'}</p>}
        {grupos.map((g) => {
          const suyas = vistas.filter((o) => o.grupo === g)
          const marcadas = suyas.filter((o) => elegidas.includes(o.value)).length
          return (
            <div key={g ?? ''} role="group" aria-label={g}>
              {g && (
                <label className={s.grupo}>
                  <input
                    type="checkbox"
                    aria-label={`Todas: ${g}`}
                    checked={marcadas === suyas.length}
                    ref={(el) => {
                      if (el) el.indeterminate = marcadas > 0 && marcadas < suyas.length
                    }}
                    onChange={(e) => cambiar(suyas.map((o) => o.value), e.target.checked)}
                  />
                  {g}
                </label>
              )}
              {suyas.map((o) => (
                <label key={o.value} className={s.casilla}>
                  <input
                    type="checkbox"
                    checked={elegidas.includes(o.value)}
                    onChange={(e) => cambiar([o.value], e.target.checked)}
                  />
                  {o.icono}
                  <span>{o.label}</span>
                </label>
              ))}
            </div>
          )
        })}
      </div>
    </>
  )
}
