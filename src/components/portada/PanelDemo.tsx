import { useState, type ReactNode } from 'react'
import {
  COLOR,
  CATEGORIAS,
  CUENTAS,
  DEUDA,
  DISTRIBUCION,
  FIJOS,
  INVERSIONES,
  PATRIMONIO,
  SERIE_AHORROS,
  SERIE_INVERSIONES,
  SERIE_PATRIMONIO,
  curva,
  eur,
} from './datos'
import { ICONOS_MENU } from './iconos'
import {
  BarrasFlujo,
  DeudaActiva,
  Fila,
  GastosFijos,
  Icono,
  Leyenda,
  ListaCategorias,
  Marca,
  Rosco,
  Widget,
} from './piezas'
import p from '@/pages/Portada.module.css'
import s from './PanelDemo.module.css'

type Tema = 'oscuro' | 'claro'

const RESUMEN = [
  { nombre: 'Patrimonio neto', valor: PATRIMONIO, clase: s.up },
  { nombre: 'Cuentas / ahorros', valor: CUENTAS.total },
  { nombre: 'Inversiones', valor: INVERSIONES, clase: s.up },
  { nombre: 'Deuda total', valor: DEUDA.pendiente, clase: s.down },
  { nombre: 'Gasto fijo próximo mes', valor: FIJOS.total, clase: s.aviso },
]

function Evolucion() {
  return (
    <>
      <div className={s.periodos}>
        {['YTD', '1 año', '5 años', 'Máx'].map((t) => (
          <span key={t} className={t === '1 año' ? s.periodoActivo : ''}>
            {t}
          </span>
        ))}
      </div>
      <div className={s.grafico}>
        <div className={s.ejeY}>
          {[35, 30, 25, 20, 15, 10].map((n) => (
            <span key={n}>{n}.000 €</span>
          ))}
        </div>
        <svg
          viewBox="0 0 760 200"
          preserveAspectRatio="none"
          role="img"
          aria-label="Evolución de patrimonio, inversiones y ahorros en un año, con datos de ejemplo"
        >
          {[0, 40, 80, 120, 160, 200].map((y) => (
            <line key={y} className={s.rejilla} x1="0" x2="760" y1={y} y2={y} />
          ))}
          <path
            d={`${curva(SERIE_PATRIMONIO)} L760 200 L0 200 Z`}
            fill="rgba(47, 129, 247, 0.12)"
          />
          <path className={s.linea} d={curva(SERIE_PATRIMONIO)} stroke={COLOR.azul} />
          <path className={s.linea} d={curva(SERIE_INVERSIONES)} stroke={COLOR.verde} />
          <path className={s.linea} d={curva(SERIE_AHORROS)} stroke={COLOR.ambar} />
        </svg>
      </div>
      <div className={s.ejeX}>
        {[0, 2, 4, 6, 8, 10].map((mes) => (
          <span key={mes} style={{ left: `${(mes / 11) * 100}%` }}>
            {String(mes + 1).padStart(2, '0')}/26
          </span>
        ))}
      </div>
      <Leyenda
        items={[
          { nombre: 'Patrimonio', color: COLOR.azul },
          { nombre: 'Inversiones', color: COLOR.verde },
          { nombre: 'Ahorros', color: COLOR.ambar },
        ]}
      />
    </>
  )
}

const WIDGETS: {
  id: string
  boton: string
  titulo: string
  clase: string
  contenido: ReactNode
}[] = [
  {
    id: 'evolucion',
    boton: 'Evolución',
    titulo: 'Evolución del patrimonio',
    clase: s.muyAncho,
    contenido: <Evolucion />,
  },
  {
    id: 'distribucion',
    boton: 'Distribución',
    titulo: 'Distribución del patrimonio',
    clase: s.estrecho,
    contenido: (
      <div className={s.distribucion}>
        <Rosco items={DISTRIBUCION} lado={168} />
        <Leyenda items={DISTRIBUCION} />
      </div>
    ),
  },
  {
    id: 'flujo',
    boton: 'Flujo de caja',
    titulo: 'Flujo de caja',
    clase: s.ancho,
    contenido: <BarrasFlujo alto={150} />,
  },
  {
    id: 'fijos',
    boton: 'Gastos fijos',
    titulo: 'Gastos fijos mensuales',
    clase: s.normal,
    contenido: <GastosFijos />,
  },
  {
    id: 'cuentas',
    boton: 'Cuentas',
    titulo: 'Cuentas',
    clase: s.normal,
    contenido: (
      <>
        <Fila texto="Cuenta nómina" valor={eur(CUENTAS.nomina)} />
        <Fila texto="Ahorro" valor={eur(CUENTAS.ahorro)} />
        <Fila texto="Efectivo" valor={eur(CUENTAS.efectivo)} />
        <Fila texto={<strong>Total</strong>} valor={eur(CUENTAS.total)} />
      </>
    ),
  },
  {
    id: 'categorias',
    boton: 'Categorías',
    titulo: 'Gastos por categoría',
    clase: s.medio,
    contenido: (
      <div className={s.categorias}>
        <Rosco items={CATEGORIAS} lado={130} />
        <ListaCategorias />
      </div>
    ),
  },
  {
    id: 'deudas',
    boton: 'Deudas',
    titulo: 'Deudas activas',
    clase: s.normal,
    contenido: <DeudaActiva />,
  },
]

/** Panel de muestra: se quitan y ponen widgets y se cambia de tema, como en la app. */
export default function PanelDemo() {
  const [tema, setTema] = useState<Tema>('oscuro')
  // En el móvil se empieza con dos: apilados, los cinco no caben en la pantalla.
  const [visibles, setVisibles] = useState<string[]>(() =>
    window.matchMedia?.('(max-width: 900px)').matches
      ? ['evolucion', 'fijos']
      : ['evolucion', 'distribucion', 'fijos', 'cuentas', 'deudas'],
  )

  function alternar(id: string) {
    setVisibles((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  }

  return (
    <>
      <div className={s.temas} role="group" aria-label="Tema del panel">
        {(['oscuro', 'claro'] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tema === t} onClick={() => setTema(t)}>
            {t === 'oscuro' ? 'Oscuro' : 'Claro'}
          </button>
        ))}
      </div>
      <div className={s.botones} role="group" aria-label="Widgets del panel">
        {WIDGETS.map((w) => (
          <button
            key={w.id}
            type="button"
            aria-pressed={visibles.includes(w.id)}
            onClick={() => alternar(w.id)}
          >
            {w.boton}
          </button>
        ))}
      </div>

      <div className={`${s.panel} ${p[tema]}`}>
        <div className={s.lateral}>
          <div className={s.lateralMarca}>
            <Marca tamano="mini" />
          </div>
          <div className={s.menu}>
            {ICONOS_MENU.map(([nombre, trazo]) => (
              <span key={nombre} className={nombre === 'Dashboard' ? s.menuActivo : ''}>
                <Icono d={trazo} lado={17} />
                {nombre}
              </span>
            ))}
          </div>
        </div>
        <div className={s.contenido}>
          <div className={s.cabecera}>
            <strong>Dashboard</strong>
            <span>+ Añadir widget</span>
          </div>
          <div className={s.resumen}>
            {RESUMEN.map((r) => (
              <div key={r.nombre}>
                <span>{r.nombre}</span>
                <strong className={r.clase}>{eur(r.valor)}</strong>
              </div>
            ))}
          </div>
          <div className={s.widgets}>
            {WIDGETS.filter((w) => visibles.includes(w.id)).map((w) => (
              <Widget key={w.id} titulo={w.titulo} className={w.clase}>
                {w.contenido}
              </Widget>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
