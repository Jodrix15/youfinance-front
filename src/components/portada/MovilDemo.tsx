import { useState, type FormEvent, type ReactNode } from 'react'
import { CARTERA, COLOR, DEUDA, INVERSIONES, eur } from './datos'
import { Barra, DeudaActiva, Fila, Rosco } from './piezas'
import p from '@/pages/Portada.module.css'
import s from './MovilDemo.module.css'

const FUNCIONES = [
  {
    id: 'movimiento',
    titulo: 'Apuntar un movimiento',
    texto: 'Lo que gastas e ingresas, agrupado por día y con su categoría.',
  },
  {
    id: 'presupuesto',
    titulo: 'Ponerte un presupuesto',
    texto: 'Un tope por categoría y lo que te queda hasta final de mes.',
  },
  {
    id: 'deuda',
    titulo: 'Ver bajar una deuda',
    texto: 'Cuánto has pagado, cuánto falta y la cuota de cada mes.',
  },
  {
    id: 'inversion',
    titulo: 'Seguir tus inversiones',
    texto: 'Fondos, ETF y cripto juntos, repartidos por tipo.',
  },
] as const

type Funcion = (typeof FUNCIONES)[number]['id']

interface Apunte {
  importe: number
  categoria: string
  descripcion: string
}

function Pantalla({
  titulo,
  accion,
  children,
}: {
  titulo: string
  accion?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={s.pantalla}>
      <div className={s.barraTitulo}>
        <strong>{titulo}</strong>
        {accion}
      </div>
      {children}
    </div>
  )
}

function Dia({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <div className={s.dia}>{titulo}</div>
      <div className={s.caja}>{children}</div>
    </div>
  )
}

function Movimiento({ texto, detalle, valor }: { texto: string; detalle: string; valor: number }) {
  return (
    <Fila
      texto={texto}
      detalle={detalle}
      valor={eur(valor, true)}
      tono={valor > 0 ? 'up' : undefined}
    />
  )
}

/** Alta de un gasto de prueba. No se guarda en ningún sitio. */
function Movimientos() {
  const [abierto, setAbierto] = useState(false)
  const [apunte, setApunte] = useState<Apunte | null>(null)

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const datos = new FormData(e.currentTarget)
    const importe = Number(String(datos.get('importe')).trim().replace(',', '.'))
    setApunte({
      importe: Number.isFinite(importe) ? Math.abs(importe) : 0,
      categoria: String(datos.get('categoria')),
      descripcion: String(datos.get('descripcion')).trim() || 'Sin descripción',
    })
    setAbierto(false)
  }

  if (abierto) {
    return (
      <Pantalla titulo="Nuevo movimiento">
        <form className={s.formulario} onSubmit={guardar}>
          <label>
            Importe
            <input name="importe" inputMode="decimal" maxLength={8} defaultValue="12,40" />
          </label>
          <label>
            Categoría
            <select name="categoria" defaultValue="Ocio">
              <option>Ocio</option>
              <option>Supermercado</option>
              <option>Coche</option>
            </select>
          </label>
          <label>
            Descripción
            <input name="descripcion" maxLength={22} defaultValue="Palomitas" />
          </label>
          <div className={s.acciones}>
            <button type="button" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
            <button type="submit" className={s.principal}>
              Guardar
            </button>
          </div>
        </form>
      </Pantalla>
    )
  }

  return (
    <Pantalla
      titulo="Movimientos"
      accion={
        <button type="button" className={s.nuevo} onClick={() => setAbierto(true)}>
          + Movimiento
        </button>
      }
    >
      <Dia titulo="Hoy">
        {apunte && (
          <Movimiento
            texto={apunte.descripcion}
            detalle={apunte.categoria}
            valor={-apunte.importe}
          />
        )}
        <Movimiento texto="Compra semanal" detalle="Supermercado" valor={-42.3} />
        <Movimiento texto="Café" detalle="Ocio" valor={-3.2} />
      </Dia>
      <Dia titulo="Ayer">
        <Movimiento texto="Gasolina" detalle="Coche" valor={-38} />
        <Movimiento texto="Cine" detalle="Ocio" valor={-16.8} />
      </Dia>
      <Dia titulo="28 de diciembre">
        <Movimiento texto="Nómina" detalle="Ingreso activo" valor={2150} />
      </Dia>
    </Pantalla>
  )
}

const PARTIDAS = [
  { nombre: 'Supermercado', gastado: 286, tope: 400, color: COLOR.verde },
  { nombre: 'Ocio', gastado: 94, tope: 150, color: COLOR.morado },
  { nombre: 'Gasolina', gastado: 61, tope: 90, color: COLOR.ambar },
]

const PANTALLAS: Record<Funcion, ReactNode> = {
  movimiento: <Movimientos />,
  presupuesto: (
    <Pantalla titulo="Presupuestos">
      {PARTIDAS.map((x) => (
        <div key={x.nombre} className={s.partida}>
          <div>
            <span>{x.nombre}</span>
            <strong>
              {x.gastado} de {x.tope} €
            </strong>
          </div>
          <Barra porcentaje={(x.gastado / x.tope) * 100} color={x.color} />
          <small>Quedan {x.tope - x.gastado} €</small>
        </div>
      ))}
      <div className={s.total}>
        <span>Total</span>
        <span>441 de 640 €</span>
      </div>
    </Pantalla>
  ),
  deuda: (
    <Pantalla titulo="Deudas">
      <div className={s.partida}>
        <DeudaActiva />
      </div>
      <div className={s.caja}>
        <Fila texto="Importe inicial" valor={eur(DEUDA.inicial)} />
        <Fila texto="Pagado" valor={eur(DEUDA.pagado)} tono="up" />
        <Fila texto="Cuotas pagadas" valor="18 de 48" />
        <Fila texto="Cuotas pendientes" valor="30" />
      </div>
    </Pantalla>
  ),
  inversion: (
    <Pantalla titulo="Inversiones">
      <div className={`${s.partida} ${s.cartera}`}>
        <Rosco items={CARTERA} lado={140} />
        <strong>{eur(INVERSIONES)}</strong>
      </div>
      <div className={s.caja}>
        {CARTERA.map((c) => (
          <Fila key={c.nombre} texto={c.nombre} valor={eur(c.valor)} />
        ))}
      </div>
    </Pantalla>
  ),
}

/** Cuatro funciones a los lados de un móvil que enseña la elegida. */
export default function MovilDemo() {
  const [activa, setActiva] = useState<Funcion>('movimiento')

  const columna = (funciones: readonly (typeof FUNCIONES)[number][]) => (
    <div className={s.columna}>
      {funciones.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={activa === f.id}
          onClick={() => setActiva(f.id)}
        >
          <span className={s.titulo}>{f.titulo}</span>
          <span className={s.texto}>{f.texto}</span>
        </button>
      ))}
    </div>
  )

  return (
    <div className={s.demo}>
      {columna(FUNCIONES.slice(0, 2))}
      <div className={`${s.movil} ${p.claro}`}>
        <div>{PANTALLAS[activa]}</div>
      </div>
      {columna(FUNCIONES.slice(2))}
    </div>
  )
}
