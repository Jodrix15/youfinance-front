import type { ReactNode } from 'react'
import { LogoIcon } from '@/components/ui/LogoIcon'
import {
  CATEGORIAS,
  COLOR,
  DEUDA,
  FIJOS,
  GASTOS_MES,
  INGRESOS_MES,
  curva,
  eur,
  suma,
  type Porcion,
} from './datos'
import s from './piezas.module.css'

// Piezas sueltas con el aspecto de la app. Los gráficos van en SVG propio para
// que la portada no tenga que descargar Chart.js.

export function Icono({ d, lado }: { d: string; lado: number }) {
  return (
    <svg className={s.icono} viewBox="0 0 16 16" width={lado} height={lado} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export function Marca({ tamano = 'normal' }: { tamano?: 'normal' | 'mini' }) {
  return (
    <span className={`${s.marca} ${tamano === 'mini' ? s.marcaMini : ''}`}>
      <span className={s.marcaIcono}>
        <LogoIcon />
      </span>
      <span>
        You<span className={s.marcaColor}>Finance</span>
      </span>
    </span>
  )
}

interface FilaProps {
  texto: ReactNode
  valor: ReactNode
  detalle?: string
  tono?: 'up' | 'down'
}

export function Fila({ texto, valor, detalle, tono }: FilaProps) {
  return (
    <div className={s.fila}>
      <span className={s.filaTexto}>
        <span>{texto}</span>
        {detalle && <span className={s.filaDetalle}>{detalle}</span>}
      </span>
      <span className={`${s.filaValor} ${tono ? s[tono] : ''}`}>{valor}</span>
    </div>
  )
}

export function Widget({
  titulo,
  className = '',
  children,
}: {
  titulo: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`${s.widget} ${className}`}>
      <div className={s.widgetTitulo}>{titulo}</div>
      <div className={s.widgetCuerpo}>{children}</div>
    </div>
  )
}

export function Barra({ porcentaje, color }: { porcentaje: number; color: string }) {
  return (
    <div className={s.barra}>
      <div style={{ width: `${porcentaje}%`, background: color }} />
    </div>
  )
}

export function Leyenda({ items }: { items: { nombre: string; color: string }[] }) {
  return (
    <div className={s.leyenda}>
      {items.map((i) => (
        <span key={i.nombre}>
          <i style={{ background: i.color }} />
          {i.nombre}
        </span>
      ))}
    </div>
  )
}

export function Curva({
  valores,
  className,
  grosor = 2,
  ...escala
}: {
  valores: number[]
  className?: string
  grosor?: number
  ancho?: number
  alto?: number
  min?: number
  max?: number
}) {
  const { ancho = 760, alto = 200 } = escala
  const d = curva(valores, escala)
  return (
    <svg
      className={className}
      viewBox={`0 0 ${ancho} ${alto}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={`${d} L${ancho} ${alto} L0 ${alto} Z`} fill="rgba(47, 129, 247, 0.16)" />
      <path
        d={d}
        fill="none"
        stroke={COLOR.azul}
        strokeWidth={grosor}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

const RADIO = 40
const VUELTA = 2 * Math.PI * RADIO

export function Rosco({ items, lado }: { items: Porcion[]; lado: number }) {
  const total = suma(items.map((i) => i.valor))
  const largos = items.map((i) => (i.valor / total) * VUELTA)
  const reparto = items.map((i) => `${i.nombre} ${Math.round((i.valor / total) * 100)} %`)
  return (
    <svg
      className={s.rosco}
      viewBox="0 0 100 100"
      width={lado}
      height={lado}
      role="img"
      aria-label={`Reparto: ${reparto.join(', ')}`}
    >
      {items.map((i, n) => (
        <circle
          key={i.nombre}
          cx="50"
          cy="50"
          r={RADIO}
          fill="none"
          stroke={i.color}
          strokeWidth="17"
          strokeDasharray={`${largos[n] - 1} ${VUELTA - largos[n] + 1}`}
          strokeDashoffset={-suma(largos.slice(0, n))}
          transform="rotate(-90 50 50)"
        />
      ))}
    </svg>
  )
}

export function ListaCategorias() {
  const total = suma(CATEGORIAS.map((c) => c.valor))
  return (
    <div className={s.categorias}>
      {CATEGORIAS.map((c) => (
        <div key={c.nombre} className={s.categoria}>
          <span className={s.categoriaNombre}>
            <i style={{ background: c.color }} />
            {c.nombre}
          </span>
          <strong>{eur(c.valor)}</strong>
          <span className={s.categoriaPeso}>{Math.round((c.valor / total) * 100)}%</span>
        </div>
      ))}
      <div className={`${s.categoria} ${s.categoriaTotal}`}>
        <span>Total</span>
        <span>{eur(total)}</span>
      </div>
    </div>
  )
}

export function BarrasFlujo({ alto }: { alto: number }) {
  const altura = (v: number) => `${Math.round(v / 32)}%`
  return (
    <>
      <div
        className={s.flujo}
        style={{ height: alto }}
        role="img"
        aria-label="Ingresos y gastos de cada mes de 2026, con datos de ejemplo"
      >
        {INGRESOS_MES.map((ingreso, mes) => (
          <div key={mes}>
            <i style={{ height: altura(ingreso), background: COLOR.verde }} />
            <i style={{ height: altura(GASTOS_MES[mes]), background: COLOR.rojo }} />
          </div>
        ))}
      </div>
      <div className={s.meses} aria-hidden="true">
        {[...'EFMAMJJASOND'].map((letra, mes) => (
          <span key={mes}>{letra}</span>
        ))}
      </div>
      <Leyenda
        items={[
          { nombre: 'Ingresos', color: COLOR.verde },
          { nombre: 'Gastos', color: COLOR.rojo },
        ]}
      />
    </>
  )
}

export function GastosFijos() {
  return (
    <>
      <Fila texto={<span className={s.suave}>Suscripciones</span>} valor={eur(FIJOS.suscripciones)} />
      <Fila texto={<span className={s.suave}>Recurrentes</span>} valor={eur(FIJOS.recurrentes)} />
      <Fila texto={<span className={s.suave}>Cuotas de deuda</span>} valor={eur(FIJOS.cuotas)} />
      <Fila texto={<strong>Total enero</strong>} valor={<strong>{eur(FIJOS.total)}</strong>} />
    </>
  )
}

export function DeudaActiva() {
  return (
    <div className={s.deuda}>
      <div className={s.entre}>
        <strong>Préstamo coche</strong>
        <strong className={s.down}>{eur(DEUDA.pendiente)}</strong>
      </div>
      <Barra porcentaje={(DEUDA.pagado / DEUDA.inicial) * 100} color={COLOR.verde} />
      <div className={`${s.entre} ${s.nota}`}>
        <span>Pagado 37,5 %</span>
        <span>{eur(DEUDA.cuota)} al mes</span>
      </div>
    </div>
  )
}
