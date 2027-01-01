import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import MovilDemo from '@/components/portada/MovilDemo'
import PanelDemo from '@/components/portada/PanelDemo'
import {
  CATEGORIAS,
  CUENTAS,
  FIJOS,
  GASTOS_MES,
  INGRESOS_MES,
  INVERSIONES,
  PATRIMONIO,
  SERIE_FONDO,
  SERIE_PATRIMONIO,
  eur,
  suma,
} from '@/components/portada/datos'
import { TROFEO } from '@/components/portada/iconos'
import {
  BarrasFlujo,
  Curva,
  DeudaActiva,
  Fila,
  GastosFijos,
  Icono,
  ListaCategorias,
  Marca,
  Rosco,
  Widget,
} from '@/components/portada/piezas'
import s from './Portada.module.css'

// Página pública: es lo que ve en «/» quien no ha iniciado sesión. Va solo en
// castellano, porque sin sesión no hay idioma elegido. Todo lo que afirma tiene que
// existir en la app: si se quita una función, se quita también de aquí.

const RUTA_ENTRAR = '/login'
const RUTA_REGISTRO = '/login?registro'

const SECCIONES = [
  ['panel', 'El panel'],
  ['funciones', 'Qué puedes hacer'],
  ['empezar', 'Cómo empezar'],
  ['preguntas', 'Preguntas'],
]

const LOGROS = [
  { nombre: 'Tasa de ahorro', texto: 'Ahorra el 10 % de lo que ingresas en 12 meses.', ok: true },
  { nombre: 'Meses ahorrando', texto: 'Gasta menos de lo que ingresas 9 de 12 meses.', ok: true },
  { nombre: 'Colchón', texto: 'Ten tres meses de gasto en tus cuentas.', ok: true },
  { nombre: 'Sin deudas', texto: 'Paga todo lo que debes.', ok: false },
]

const PASOS = [
  ['Crea tus cuentas', 'Pon el nombre y el saldo de hoy. Con eso ya ves tu patrimonio.'],
  [
    'Añade lo que se repite',
    'Suscripciones, recibos y cuotas, para saber cuánto se va cada mes.',
  ],
  ['Apunta el día a día', 'A mano o con el CSV del banco. El panel se actualiza solo.'],
]

const PREGUNTAS = [
  ['¿Se conecta con mi banco?', 'No, y tampoco te pide sus claves.'],
  [
    '¿Tengo que apuntarlo todo a mano?',
    'Puedes hacerlo a mano o subir el CSV de tu banco y elegir la categoría de cada línea.',
  ],
  [
    '¿Funciona en el móvil?',
    'Sí, desde el navegador. También puedes añadirla a la pantalla de inicio y abrirla como una app.',
  ],
  ['¿Puedo sacar mis movimientos?', 'Sí. Los de cada cuenta se descargan en un CSV.'],
  [
    '¿En qué monedas funciona?',
    'Euro, dólar y libra. Eliges una y la app la usa en todos los importes.',
  ],
]

const LINEAS_CSV = [
  { concepto: 'COMPRA TARJETA SUPER', valor: -42.3, destino: 'Supermercado' },
  { concepto: 'RECIBO LUZ', valor: -62, destino: 'Vivienda' },
  { concepto: 'ABONO NOMINA', valor: 2150, destino: 'Nómina' },
  { concepto: 'TRASPASO AHORRO', valor: -200, destino: 'Transferencia a Ahorro' },
  { concepto: 'COMISION', valor: -3, destino: 'No importar', fuera: true },
]

function Bloque({
  etiqueta,
  titulo,
  texto,
  invertido,
  children,
}: {
  etiqueta: string
  titulo: string
  texto: string
  invertido?: boolean
  children: ReactNode
}) {
  return (
    <div className={`${s.bloque} ${invertido ? s.bloqueInvertido : ''}`}>
      <div className={s.bloqueTexto}>
        <p className={s.etiqueta}>{etiqueta}</p>
        <h2>{titulo}</h2>
        <p className={s.parrafo}>{texto}</p>
      </div>
      <div className={s.bloqueMuestra}>{children}</div>
    </div>
  )
}

function Hero() {
  return (
    <section className={s.hero}>
      <Curva
        className={s.curva}
        valores={SERIE_FONDO}
        grosor={9}
        ancho={1440}
        alto={430}
        min={22500}
        max={33500}
      />
      <div className={s.heroTexto}>
        <h1>Todo tu dinero, de un vistazo</h1>
        <p>Cuentas, gastos fijos, deudas e inversiones en un panel que ordenas a tu manera.</p>
        <div className={s.botones}>
          <Link className={s.boton} to={RUTA_REGISTRO}>
            Tengo un código
          </Link>
          <Link className={`${s.boton} ${s.botonOscuro}`} to={RUTA_ENTRAR}>
            Entrar
          </Link>
        </div>
      </div>

      <div className={`${s.heroMuestra} ${s.oscuro}`}>
        <div
          className={s.heroMovil}
          role="img"
          aria-label="El panel de YouFinance en el móvil, con datos de ejemplo"
        >
          <div>
            <div className={s.heroMovilBarra}>
              <Marca tamano="mini" />
              <span className={s.avatar}>A</span>
            </div>
            <div className={s.patrimonio}>
              <span>Patrimonio neto</span>
              <strong>{eur(PATRIMONIO)}</strong>
              <span className={s.sube}>+870,50 € este mes</span>
              <Curva valores={SERIE_PATRIMONIO} grosor={3} min={21000} max={33000} />
            </div>
            <Widget titulo="Gastos por categoría">
              <div className={s.categoriasMini}>
                <Rosco items={CATEGORIAS} lado={104} />
                <div>
                  {CATEGORIAS.map((c) => (
                    <span key={c.nombre}>
                      <i style={{ background: c.color }} />
                      <span>{c.nombre}</span>
                      <strong>{Math.round(c.valor)} €</strong>
                    </span>
                  ))}
                </div>
              </div>
            </Widget>
            <Widget titulo="Gastos fijos mensuales">
              <GastosFijos />
            </Widget>
            <Widget titulo="Deudas activas">
              <DeudaActiva />
            </Widget>
          </div>
        </div>
        <div className={`${s.flotante} ${s.flotanteCuentas}`} aria-hidden="true">
          <Fila texto="Cuenta nómina" valor={eur(CUENTAS.nomina)} />
          <Fila texto="Ahorro" valor={eur(CUENTAS.ahorro)} />
          <Fila texto="Inversiones" valor={eur(INVERSIONES)} />
        </div>
        <div className={`${s.flotante} ${s.flotanteFijo}`} aria-hidden="true">
          <span>Gasto fijo en enero</span>
          <strong>{eur(FIJOS.total)}</strong>
        </div>
      </div>
    </section>
  )
}

function Detalle() {
  const ingresos = suma(INGRESOS_MES)
  const ahorro = ingresos - suma(GASTOS_MES)
  const tasa = ((ahorro / ingresos) * 100).toFixed(1).replace('.', ',')

  return (
    <section className={`${s.seccion} ${s.detalle}`}>
      <Bloque
        etiqueta="Gastos fijos"
        titulo="Sabes lo que se va antes de que se vaya"
        texto="Alquiler, luz, gimnasio y cuotas en un solo total. Si un precio cambia, guardas el nuevo y conservas el anterior."
      >
        <div className={`${s.pila} ${s.claro}`}>
          <div className={s.tarjeta}>
            <div className={s.tarjetaTitulo}>
              <strong>Recurrentes</strong>
              <span>{eur(FIJOS.recurrentes)} al mes</span>
            </div>
            <Fila texto="Alquiler" detalle="Cada mes" valor={eur(480)} />
            <Fila texto="Luz" detalle="Importe variable" valor={eur(62)} />
            <Fila texto="Fibra" detalle="Cada mes" valor={eur(35)} />
            <Fila texto="Agua" detalle="Importe variable" valor={eur(35)} />
          </div>
          <div className={s.tarjeta}>
            <div className={s.tarjetaTitulo}>
              <strong>Suscripciones</strong>
              <span>{eur(FIJOS.suscripciones)} al mes</span>
            </div>
            <Fila texto="Gimnasio" detalle="Cada mes" valor={eur(22.99)} />
            <Fila texto="Streaming" detalle="Cada mes" valor={eur(12.99)} />
            <Fila texto="Música" detalle="Cada mes" valor={eur(10.99)} />
          </div>
        </div>
      </Bloque>

      <Bloque
        invertido
        etiqueta="Flujo de caja"
        titulo="Cuánto entra, cuánto sale y cuánto queda"
        texto="Mes a mes, con tu ahorro del año y el porcentaje que representa."
      >
        <div className={`${s.tarjeta} ${s.tarjetaFlujo} ${s.claro}`}>
          <div className={s.flujoTitulo}>
            <strong>Flujo de caja</strong>
            <span>2026</span>
          </div>
          <BarrasFlujo alto={190} />
          <div className={s.flujoPie}>
            <span>
              Ahorro <strong>{eur(ahorro)}</strong>
            </span>
            <span>
              Tasa <strong>{tasa} %</strong>
            </span>
          </div>
        </div>
      </Bloque>

      <Bloque
        etiqueta="Categorías"
        titulo="En qué se te va el mes"
        texto="Cada gasto con su categoría y su color, y el peso que tiene en el total."
      >
        <div className={`${s.tarjeta} ${s.tarjetaCategorias} ${s.claro}`}>
          <Rosco items={CATEGORIAS} lado={160} />
          <ListaCategorias />
        </div>
      </Bloque>
    </section>
  )
}

function Banco() {
  return (
    <section className={s.banco}>
      <div className={s.bancoTexto}>
        <h2>Tu banco no entra aquí</h2>
        <p className={s.parrafo}>
          YouFinance no se conecta a ninguna entidad ni te pide sus claves. Apuntas los movimientos
          a mano o subes el CSV que descargas de tu banco.
        </p>
        <p className={s.parrafo}>
          Antes de importar ves cada línea y eliges su categoría. Lo que no quieras, se queda fuera.
        </p>
      </div>
      <div className={`${s.csv} ${s.oscuro}`}>
        <div className={s.csvTitulo}>Importar movimientos</div>
        {LINEAS_CSV.map((l) => (
          <div key={l.concepto} className={s.csvLinea}>
            <span>{l.concepto}</span>
            <strong>{eur(l.valor, true)}</strong>
            <span className={l.fuera ? s.csvFuera : s.csvDestino}>{l.destino}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Portada() {
  // La página se carga bajo demanda: cuando el navegador busca el destino de un
  // enlace como «/#preguntas», la sección aún no existe.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  return (
    <div className={`${s.portada} ${s.claro}`}>
      <div className={s.barra}>
        <header>
          <Marca />
          <nav aria-label="Secciones">
            {SECCIONES.map(([id, nombre]) => (
              <a key={id} href={`#${id}`}>
                {nombre}
              </a>
            ))}
          </nav>
          <Link className={s.boton} to={RUTA_ENTRAR}>
            Entrar
          </Link>
        </header>
      </div>

      <main>
        <Hero />

        <section id="panel" className={s.panel}>
          <div className={s.intro}>
            <h2>Un panel montado a tu gusto</h2>
            <p className={s.parrafo}>
              Decides qué widgets ves, dónde van y cuánto ocupan. Pruébalo: toca uno para quitarlo o
              ponerlo.
            </p>
          </div>
          <PanelDemo />
          <p className={s.aviso}>Todas las cifras de esta página son de ejemplo.</p>
        </section>

        <section id="funciones" className={s.funciones}>
          <div className={s.intro}>
            <h2>Lo que puedes hacer</h2>
            <p className={s.parrafo}>
              Toca cada una para verla en el móvil. En la primera puedes apuntar un gasto de prueba.
            </p>
          </div>
          <MovilDemo />
        </section>

        <Detalle />
        <Banco />

        <section className={s.seccion}>
          <div className={s.intro}>
            <h2>Ahorrar también se celebra</h2>
            <p className={s.parrafo}>
              44 trofeos por tus hábitos, no por cuánto ganas, desde tu primera cuenta hasta quedarte
              sin deudas.
            </p>
          </div>
          <div className={s.logros}>
            {LOGROS.map((l) => (
              <div key={l.nombre} className={l.ok ? s.logroConseguido : ''}>
                <Icono d={TROFEO} lado={26} />
                <strong>{l.nombre}</strong>
                <p>{l.texto}</p>
                <span>{l.ok ? 'Conseguido' : 'Sin conseguir'}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="empezar" className={s.seccion}>
          <h2>Empiezas en tres pasos</h2>
          <ol className={s.pasos}>
            {PASOS.map(([titulo, texto], i) => (
              <li key={titulo}>
                <span className={s.numero}>{i + 1}</span>
                <strong>{titulo}</strong>
                <p>{texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="preguntas" className={`${s.seccion} ${s.preguntas}`}>
          <h2>Preguntas frecuentes</h2>
          <div>
            {PREGUNTAS.map(([pregunta, respuesta], i) => (
              <details key={pregunta} open={i === 0}>
                <summary>
                  {pregunta}
                  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                    <path d="M10 3v14M3 10h14" />
                  </svg>
                </summary>
                <p>{respuesta}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={s.cierre}>
          <h2>Empieza a ver todo tu dinero</h2>
          <p className={s.parrafo}>
            Ahora mismo se entra con invitación. Si tienes un código, crea tu cuenta con él.
          </p>
          <div className={s.botones}>
            <Link className={`${s.boton} ${s.botonBlanco}`} to={RUTA_REGISTRO}>
              Tengo un código
            </Link>
            <Link className={`${s.boton} ${s.botonBorde}`} to={RUTA_ENTRAR}>
              Entrar
            </Link>
          </div>
        </section>
      </main>

      <footer className={s.pie}>
        <Marca />
      </footer>
    </div>
  )
}
