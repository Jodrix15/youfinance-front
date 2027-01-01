// Tipos espejo de los DTOs del backend Spring (com.example.finanzas.dto.*)

// TRANSFERENCIA es un traspaso entre dos cuentas propias. No es ingreso ni
// gasto: el backend lo guarda como dos apuntes (salida negativa en origen,
// entrada positiva en destino) con el mismo transferenciaId.
export type TipoMovimiento = 'GASTO' | 'INGRESO' | 'INVERSION' | 'TRANSFERENCIA'
// Familia de un ingreso según el esfuerzo (solo aplica a categorías de tipo INGRESO).
export type OrigenIngreso = 'ACTIVO' | 'PASIVO' | 'INVERSION'
export type Frecuencia = 'MENSUAL' | 'ANUAL'
export type TipoPago = 'RECURRENTE' | 'SUSCRIPCION'
/** Fijo: siempre el mismo importe. Variable: cambia en cada cobro (luz, agua...). */
export type TipoImporte = 'FIJO' | 'VARIABLE'
export type Role = 'ROLE_ADMIN' | 'ROLE_USER'
export type Moneda = 'EUR' | 'USD' | 'GBP'
/** Corriente (banco) o de inversión (Mintos, broker…). */
export type TipoCuenta = 'CORRIENTE' | 'INVERSION'
/** Clase de plataforma de una cuenta de inversión (solo etiqueta). */
export type PlataformaInversion = 'BROKER' | 'FONDOS' | 'P2P' | 'ROBOADVISOR' | 'CRIPTO' | 'OTRO'

// ── Perfil / ajustes de usuario ──
export interface UserProfile {
  username: string
  email: string | null
  role: Role
  fotoPerfil: string | null
  moneda: Moneda
  idioma: string
  // Solo presente cuando la operación reemite el JWT (p.ej. al cambiar username).
  token: string | null
}

export interface UpdateProfileRequest {
  username: string
  email?: string | null
  fotoPerfil?: string | null
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface UpdatePreferencesRequest {
  moneda: Moneda
  idioma: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  password: string
  invitationCode: string
}

export interface LoginResponse {
  token: string
  username: string
  role: Role
}

export interface CuentaResponse {
  id: number
  nombreCuenta: string
  // Saldo de partida introducido al crear la cuenta.
  saldoInicial: number
  // Saldo actual = saldoInicial + suma de movimientos. Lo calcula el backend en
  // cada lectura; no existe como columna, así que no puede desincronizarse.
  // En una cuenta de inversión es el efectivo sin invertir.
  saldo: number
  tipo: TipoCuenta
  plataforma: PlataformaInversion | null
  color: string | null
  cuentaVinculadaId: number | null
  cuentaVinculadaNombre: string | null
  /** Día en que se cerró; null si está abierta. */
  cerradaEl: string | null
}

export interface CuentaDTO {
  nombreCuenta: string
  saldoInicial: number
  // Opcional: al crear, sin tipo = CORRIENTE; al editar, sin tipo = no se tocan
  // ni el tipo ni los campos de inversión.
  tipo?: TipoCuenta
  plataforma?: PlataformaInversion | null
  color?: string | null
  cuentaVinculadaId?: number | null
}

export interface TransaccionResponse {
  id: number
  cuentaId: number | null
  tipoMovimiento: TipoMovimiento
  categoriaId: number | null
  categoriaNombre: string | null
  importe: number
  descripcion: string
  fechaTransaccion: string // ISO date (yyyy-MM-dd)
  // Solo en transferencias: identifica el par de apuntes.
  transferenciaId: string | null
  // La otra cuenta del traspaso (destino si importe < 0, origen si importe > 0).
  cuentaContrapartidaId: number | null
  cuentaContrapartidaNombre: string | null
  // Hucha con la que se ha pagado un gasto; null si salió de lo libre.
  huchaId?: number | null
  huchaNombre?: string | null
}

export interface TransaccionDTO {
  tipoMovimiento: TipoMovimiento
  // Obligatorio salvo en TRANSFERENCIA, donde debe omitirse.
  categoriaId?: number
  // Obligatorio solo en TRANSFERENCIA: la otra cuenta implicada.
  cuentaDestinoId?: number
  importe: number
  descripcion?: string
  fecha: string
  // Solo al editar: cuenta a la que se cambia el movimiento.
  cuentaId?: number
  // Hucha con la que se paga un gasto. Sin él no cambia; 0 = con lo libre.
  huchaId?: number
  // Solo al crear un gasto: quién debe una parte.
  deben?: PersonaDebe[]
}

/** Campos que se pueden cambiar en uno o varios movimientos a la vez. Lo que falta no se toca. */
export interface CambiosMovimiento {
  fecha?: string
  // Vacía = se borra.
  descripcion?: string
  categoriaId?: number
  cuentaId?: number
  // Solo transferencias: la otra cuenta del traspaso.
  otraCuentaId?: number
  importe?: number
}

export interface Movimiento extends TransaccionResponse {
  cuentaNombre: string
  // El recurrente que paga; ausente con un back anterior.
  pagoDe?: PagoDe | null
  // La parte que es gasto o ingreso del usuario, con signo. Es lo que se suma en los totales.
  propio?: number
  // Quién debe parte de este gasto.
  deben?: { prestamoId: number; quien: string; importe: number; pendiente: number; perdido: number }[]
  // El préstamo que devuelve este ingreso.
  devolucionDe?: { prestamoId: number; quien: string } | null
}

export interface PersonaDebe {
  quien: string
  importe: number
}

/** Movimiento con el que salió o volvió lo que le deben. */
export interface MovimientoPrestamo {
  id: number
  descripcion: string | null
  fecha: string
  importe: number
  cuentaNombre: string
}

/** Dinero del usuario que tiene otra persona. */
export interface PrestamoResponse extends PersonaDebe {
  id: number
  motivo: string | null
  fecha: string
  prevista: string | null
  perdidoEl: string | null
  devuelto: number
  /** 0 si se ha dado por perdido. */
  pendiente: number
  perdido: number
  /** null = no está apuntado. */
  movimiento: MovimientoPrestamo | null
  cobros: MovimientoPrestamo[]
}

export interface PrestamoDTO extends PersonaDebe {
  motivo: string | null
  fecha: string
  prevista: string | null
  /** Solo al crearlo: cuenta de la que sale. null = no crea ningún movimiento. */
  cuentaId?: number | null
}

/** Un ingreso ya apuntado, o los datos para apuntarlo. */
export type CobroDTO = { transaccionId: number } | { cuentaId: number; importe: number; fecha: string }

/** Recurrente y mes ('2026-11') que paga un movimiento. */
export interface PagoDe {
  recurrenteId: number
  nombre: string
  mes: string
}

/** Página, orden y filtros de la lista de movimientos. Lo que falta o va vacío no filtra. */
export interface BusquedaMovimientos {
  page: number
  size: number
  sort: string
  tipo?: TipoMovimiento[]
  cuentaId?: number[]
  categoriaId?: number[]
  /** Fechas yyyy-mm-dd, incluidas. */
  desde?: string
  hasta?: string
  /** Sin signo: 50 vale para un gasto y para un ingreso. */
  importeMin?: number
  importeMax?: number
  q?: string
}

// Respuesta paginada del histórico global (incluye resumen del filtro completo)
export interface MovimientosPage {
  contenido: Movimiento[]
  pagina: number
  size: number
  totalElementos: number
  totalPaginas: number
  ingresos: number
  gastos: number
  inversiones: number
  diferencia: number
  // Totales de los días que asoman en la página, completos aunque el día siga en
  // otra. Vacío si no se ordena por fecha; ausente con un back anterior.
  dias?: TotalDia[]
}

/** Una de las partes en las que se reparte un movimiento. */
export interface ParteMovimiento {
  categoriaId: number
  importe: number
  descripcion?: string
}

export interface TotalDia {
  fecha: string
  movimientos: number
  // Ingresos menos gastos; null si ese día solo hay transferencias.
  total: number | null
}

// ── Resúmenes (KPIs agregados calculados en el backend) ──
export interface ResumenInversion {
  importeTotal: number
  capitalAportadoTotal: number
  plusvaliaTotal: number
  porcentajeTotal: number
  /** Efectivo sin invertir en cuentas de inversión. */
  efectivoTotal: number
  /** importeTotal + efectivoTotal. */
  valorTotal: number
  /** Ingresos cobrados en cuentas de inversión en los últimos 12 meses. */
  rendimientos12m: number
}

/** Cuenta de inversión con los totales de sus posiciones. */
export interface CuentaInversionResponse {
  id: number
  nombre: string
  plataforma: PlataformaInversion | null
  color: string | null
  cuentaVinculadaId: number | null
  cuentaVinculadaNombre: string | null
  saldoInicial: number
  efectivo: number
  capitalAportado: number
  valorPosiciones: number
  valorTotal: number
  plusvalia: number
  porcentajePlusvalia: number
  rendimientos12m: number
  numPosiciones: number
}

export interface RendimientoMes {
  anio: number
  mes: number
  importe: number
}

export interface RetiradaDTO {
  /** Posición de la que sale el dinero; sin ella sale del efectivo. */
  inversionId?: number
  cuentaDestinoId: number
  importe: number
  fecha: string
  descripcion?: string
}

export interface ResumenDeuda {
  totalPendiente: number
  totalPagado: number
  totalConIntereses: number
  gastoMensualEstimado: number
  numeroDeudas: number
}

export interface InversionResponse {
  id: number
  /** Activo concreto (p. ej. "MSCI World"); null = usar categoriaNombre. */
  nombre: string | null
  categoriaId: number | null
  categoriaNombre: string | null
  categoriaColor: string | null
  // Cuenta de inversión; null en posiciones anteriores a las cuentas ("sin cuenta").
  cuentaId: number | null
  cuentaNombre: string | null
  capitalAportado: number
  capitalTotal: number
  plusvalia: number
  porcentajePlusvalia: number | null
  /** ISIN o símbolo. */
  codigo: string | null
  /** Con cantidad, el valor es cantidad × precio. null = el valor se escribe a mano. */
  cantidad: number | null
  precio: number | null
  precioFecha: string | null
  /** true = el precio llega solo; false = a mano. */
  precioAutomatico: boolean
  /** Lo que costó cada unidad de media. */
  precioMedio: number | null
  /** No tiene precio de mercado: no falta la cantidad, es que no la hay. */
  noCotiza: boolean
  /** null = sin indicar. */
  divisa: Divisa | null
  /** Porcentaje de cada una; lo que falta hasta 100 está sin indicar. */
  zonas: Partial<Record<ZonaInversion, number>>
  sectores: Partial<Record<SectorInversion, number>>
}

export type Divisa = 'EUR' | 'USD' | 'GBP' | 'JPY' | 'CHF' | 'OTRA'
export type ZonaInversion = 'NORTEAMERICA' | 'EUROPA' | 'JAPON_PACIFICO' | 'EMERGENTES' | 'NINGUNA'
export type SectorInversion =
  | 'TECNOLOGIA'
  | 'FINANZAS'
  | 'SALUD'
  | 'CONSUMO'
  | 'INDUSTRIA'
  | 'COMUNICACIONES'
  | 'ENERGIA_MATERIALES'
  | 'OTROS'
  | 'NINGUNO'

/** Sustituye a lo que tuviera la posición. */
export type ClasificacionInversion = Pick<InversionResponse, 'divisa' | 'zonas' | 'sectores'>

export interface PeriodoRendimiento {
  anio: number
  /** null en los años. */
  mes: number | null
  rentabilidad: number | null
  ganado: number
  /** Comisiones e impuestos, en negativo. */
  gastos: number
}

/** Cuánto han rendido las posiciones, sin el efectivo. */
export interface RendimientoInversion {
  /** Primer día con datos; null = no hay ninguno. */
  desde: string | null
  /** De todo o del año pedido. Los gastos van en negativo: todo suma `ganado`. */
  total: {
    ganado: number
    valor: number
    cobrado: number
    vendido: number
    comisiones: number
    impuestos: number
    rentabilidad: number | null
    /** null con menos de un año de datos. */
    rentabilidadAnual: number | null
    rentabilidadDinero: number | null
    rentabilidadDineroAnual: number | null
  }
  anios: PeriodoRendimiento[]
  meses: PeriodoRendimiento[]
}

export type MotivoSinPrecio = 'NO_ENCONTRADO' | 'OTRA_DIVISA' | 'MUY_DISTINTO' | 'NO_DISPONIBLE'

/** Último cierre de un ISIN; sin precio, por qué. */
export interface PrecioEncontrado {
  precio: number | null
  fecha: string | null
  motivo: MotivoSinPrecio | null
}

export interface PreciosAutomaticos {
  /** false = este usuario los escribe siempre a mano. */
  activo: boolean
  actualizadas: number
  /** false = el proveedor no responde o ya no quedan consultas hoy. */
  disponible: boolean
  sinPrecio: { inversionId: number; motivo: MotivoSinPrecio }[]
}

/** Rentabilidad acumulada, en porcentaje, desde el primer día. */
export interface EvolucionRendimiento {
  inicioPedido: string
  fechas: string[]
  valores: number[]
  ganado: number
}

/** Cuánto ha cambiado el precio en un periodo. Sin variación conocida, la posición no sale. */
export interface VariacionesInversion {
  inicio: string
  /** De todas juntas, con las unidades de hoy. */
  total: number | null
  /** `desde` es posterior a `inicio` si antes no se sabía el precio. */
  posiciones: { inversionId: number; porcentaje: number; desde: string }[]
}

/** Precio de cada día; null = no se sabe. */
export interface PreciosInversion {
  fechas: string[]
  precios: ValoresPasados
}

export type TipoDeuda =
  | 'HIPOTECA'
  | 'PRESTAMO_PERSONAL'
  | 'COCHE'
  | 'ESTUDIOS'
  | 'TARJETA'
  | 'FAMILIAR'
  | 'OTRO'

export interface DeudaResponse {
  id: number
  nombreDeuda: string
  importe: number
  cantidadPendiente: number
  importeTotal: number
  cantidadPagada: number
  acreedor: string
  cuota: number
  frecuencia: Frecuencia
  interes: number
  fechaInicio: string | null
  fechaVencimiento: string | null
  /** null en las deudas anteriores a este campo. */
  tipo: TipoDeuda | null
}

export interface DeudaDTO {
  nombreDeuda: string
  importe: number
  cantidadPagada?: number
  acreedor: string
  cuota: number
  frecuencia: Frecuencia
  interes?: number
  fechaInicio?: string | null
  fechaVencimiento?: string | null
  tipo?: TipoDeuda | null
}

/** Pago de una deuda desde una cuenta: crea el gasto y suma a lo pagado. */
export interface PagoDeudaDTO {
  cuentaId: number
  categoriaId: number
  importe: number
  fecha: string
}

/** Cifras de la tarjeta de resumen del dashboard. */
export interface ResumenDashboard {
  patrimonioNeto: number
  capitalCuentas: number
  capitalInversion: number
  capitalDeuda: number
  gastoFijoProximoMes: number
}

export interface RecurrentePrecioResponse {
  id: number
  fechaVariacionImporte: string
  importe: number
}

/** Tramo de alta/baja de un recurrente. `fechaFin` null = sigue abierto. */
export interface RecurrentePeriodoResponse {
  id: number
  fechaInicio: string
  fechaFin: string | null
  /** Último cobro vencido en el tramo; derivado del día de alta. */
  fechaUltimoPago: string | null
}

export interface GastoRecurrenteResponse {
  id: number
  nombre: string
  categoriaId: number | null
  categoriaNombre: string | null
  tipoPago: TipoPago
  frecuencia: Frecuencia
  tipoImporte: TipoImporte
  fechaPrimerPago: string | null
  fechaUltimoPago: string | null
  fechaProximoPago: string | null
  /** Fecha de baja del último periodo. Null mientras esté activo. */
  fechaFin: string | null
  active: boolean
  importeActual: number | null
  historial: RecurrentePrecioResponse[]
  /** Todos los tramos de alta/baja, del más antiguo al más reciente. */
  periodos: RecurrentePeriodoResponse[]
  /** Meses enlazados con su movimiento, del más antiguo al más reciente. Ausente con un back anterior. */
  pagos?: RecurrentePagoResponse[]
}

/** Un mes pagado. El importe y la fecha son los del movimiento. */
export interface RecurrentePagoResponse {
  /** 'YYYY-MM' */
  mes: string
  transaccionId: number
  fecha: string
  importe: number
  cuentaId: number
  cuentaNombre: string
  descripcion: string | null
  /** Más de uno si el movimiento se partió: `importe` es la suma. */
  movimientos: number
}

export interface ApuntarPagoDTO {
  mes: string
  cuentaId: number
  importe: number
  fecha: string
  descripcion?: string
}

/** Gasto sin enlazar que podría ser el pago. `sugerido`: se parece bastante, pero decide el usuario. */
export interface CandidatoPago {
  transaccionId: number
  fecha: string
  importe: number
  descripcion: string | null
  categoriaNombre: string | null
  cuentaNombre: string
  sugerido: boolean
}

export interface SugerenciaPago {
  recurrenteId: number
  movimiento: CandidatoPago
}

/** El alta siempre nace activa; la baja se hace luego con ActualizarGasto. */
export interface CrearGasto {
  nombre: string
  categoriaId: number
  tipoPago: TipoPago
  frecuencia: Frecuencia
  fechaPrimerPago: string
  importeInicial: number
  /** Opcional: si no se manda, el backend lo da de alta como FIJO. */
  tipoImporte?: TipoImporte
}

export interface ActualizarGasto {
  nombre: string
  categoriaId: number
  tipoPago: TipoPago
  frecuencia: Frecuencia
  fechaPrimerPago: string
  active: boolean
  /** Opcional: si no se manda, el backend conserva el actual. */
  tipoImporte?: TipoImporte
  /** Opcional: corrige el precio del alta (primer precio del historial). */
  importeInicial?: number
}

export interface NuevoPrecioRequest {
  importe: number
  fechaVariacionImporte: string
}

export interface CategoriaResponse {
  id: number
  nombre: string
  tipo: TipoMovimiento
  // Solo presente en categorías de ingreso; null en gastos/inversiones.
  origenIngreso: OrigenIngreso | null
  // Hex #rrggbb con el que se pinta la categoría. El backend siempre asigna
  // uno al crear, pero puede llegar null en datos antiguos.
  color: string | null
  // Null si no está en ningún grupo.
  grupoId: number | null
  grupoNombre: string | null
  // Clave de lib/iconosCategoria; null = solo el color.
  icono: string | null
}

/** Grupo de categorías de un mismo tipo. */
export interface GrupoCategoria {
  id: number
  nombre: string
  tipo: TipoMovimiento
}

/** Cómo quedan las categorías de un tipo. grupoId null = las que no tienen grupo. */
export interface OrdenCategorias {
  tipo: TipoMovimiento
  grupos: { grupoId: number | null; categorias: number[] }[]
}

/** Cuántas cosas usan una categoría. Las que no se usan no llegan. */
export interface UsoCategoria {
  categoriaId: number
  movimientos: number
  recurrentes: number
  inversiones: number
  presupuestos: number
  /** Tiene ingresos en cuentas de inversión: solo puede pasar a otra de esa familia. */
  soloFamiliaInversion: boolean
}

// ── Cuerpos de petición ──
export interface InversionDTO {
  categoriaId: number
  nombre?: string | null
  capitalAportado: number
  /** Obligatorio sin cantidad; con ella lo calcula el back. */
  capitalTotal?: number
  cuentaId?: number | null
  /** Descontar el capital aportado del efectivo de la cuenta. */
  desdeEfectivo?: boolean
  /** Día de la aportación si sale del efectivo; sin ella, hoy. */
  fecha?: string
  codigo?: string
  /** Van juntos. */
  cantidad?: number
  precio?: number
  noCotiza?: boolean
  /** El precio es el último cierre del ISIN: no se manda. */
  precioAutomatico?: boolean
}

/** Compra o venta: con cantidad y precio si la posición tiene cantidad; si no, con importe. */
export interface OperacionInversionDTO {
  tipo: 'COMPRA' | 'VENTA'
  cantidad?: number
  precio?: number
  importe?: number
  /** Solo en compras. Una venta siempre deja el dinero en la cuenta. */
  desdeEfectivo?: boolean
  fecha?: string
  comision?: number
}

export interface ActualizarInversionDTO {
  aportacion?: number
  valorActual?: number
  /** Descontar la aportación del efectivo de la cuenta de la posición. */
  desdeEfectivo?: boolean
  /** Día de la aportación si sale del efectivo; sin ella, hoy. */
  fecha?: string
  /** Nuevo nombre del activo; vacío lo quita. */
  nombre?: string
  categoriaId?: number
  /** ISIN o símbolo; vacío lo quita. */
  codigo?: string
  cantidad?: number
  precio?: number
  /** true quita la cantidad y el precio: el valor pasa a escribirse a mano. */
  noCotiza?: boolean
  /** true = último cierre del ISIN; false = a mano. */
  precioAutomatico?: boolean
}

export interface CrearCategoria {
  nombre: string
  tipo: TipoMovimiento
  // Obligatorio cuando tipo === 'INGRESO'; se omite en el resto.
  origenIngreso?: OrigenIngreso | null
  // Opcional: si no se manda, el backend elige un color de la paleta que no
  // esté ya usado por otra categoría del mismo tipo.
  color?: string | null
  grupoId?: number | null
  icono?: string | null
}

// Total de ingresos de una familia y su peso sobre el total del periodo.
export interface IngresoFamiliaResponse {
  familia: OrigenIngreso | null
  total: number
  porcentaje: number
}

// Total de ingresos del periodo y su reparto por familia.
export interface ResumenIngresosResponse {
  total: number
  familias: IngresoFamiliaResponse[]
}

// Total de ingresos de una categoría, con su familia.
export interface IngresoCategoriaResponse {
  categoria: string
  familia: OrigenIngreso | null
  color: string | null
  total: number
}

// Ingresos de un mes (mes = primer día, 'YYYY-MM-DD') para la evolución:
// total y desglose por familia. Las partes suman siempre el total; los ingresos
// de categorías sin familia caen en `sinClasificar`.
export interface EvolucionIngresoResponse {
  mes: string
  total: number
  activo: number
  pasivo: number
  inversion: number
  sinClasificar: number
}

// Reparto del patrimonio para el widget de distribución: cuentas + cada
// categoría de inversión (sin deudas). El porcentaje va sobre el total.
export interface DistribucionPatrimonioResponse {
  concepto: string
  importe: number
  porcentaje: number
}

// Ingresos y gastos de un mes (1-12) del año pedido (widget de flujo de caja).
export interface FlujoCajaMesResponse {
  mes: number
  ingresos: number
  gastos: number
}

// Total gastado por categoría (widget de gastos por categoría).
export interface GastoCategoriaResponse {
  categoria: string
  color: string | null
  total: number
}

// Desglose del gasto fijo que vence en un mes concreto.
export interface GastosFijosMesResponse {
  suscripciones: number
  recurrentes: number
  cuotasDeuda: number
  total: number
}

// Rango del usuario y progreso hacia el siguiente (barra XP de la barra lateral).
export interface RangoResponse {
  nivel: number
  nombre: string
  experienciaTotal: number
  xpRangoActual: number
  xpSiguiente: number | null
  progreso: number
}

// ── Trofeos ──
export type PistaCodigo =
  | 'PASOS'
  | 'MOVIMIENTOS'
  | 'APUNTADOS'
  | 'AHORRO_MES'
  | 'TASA_AHORRO'
  | 'MESES_AHORRANDO'
  | 'COLCHON'
  | 'INVERSIONES'
  | 'DIVERSIFICACION'
  | 'DEUDAS'
  | 'HUCHAS'
export type MetalTrofeo = 'BRONCE' | 'PLATA' | 'ORO' | 'PLATINO'
export type EstadoTrofeo = 'SIN_CONSEGUIR' | 'CONSEGUIDO' | 'EN_RIESGO' | 'EN_PAUSA'

export interface Trofeo {
  codigo: string
  /** null = se consigue al hacerlo una vez. */
  objetivo: number | null
  metal: MetalTrofeo
  xp: number
  /** Se mantiene mes a mes; si no, es para siempre. */
  vivo: boolean
  fecha: string | null
  estado: EstadoTrofeo
}

export interface PistaTrofeos {
  codigo: PistaCodigo
  viva: boolean
  /** null = todavía no se sabe. */
  actual: number | null
  /** Meses terminados que faltan para poder calcularlo. */
  mesesFaltan: number
  trofeos: Trofeo[]
}

/** Lo que todavía no se ha enseñado. */
export interface AvisosTrofeos {
  primeraVez: boolean
  trofeos: string[]
  nivelAntes: number
  nivelAhora: number
}

export interface TrofeosResponse {
  conseguidos: number
  total: number
  /** Último mes terminado, «2026-12». */
  cierre: string
  rango: RangoResponse
  mejor: { nivel: number; nombre: string; mes: string }
  rangos: { nivel: number; nombre: string; xpMinimo: number }[]
  pistas: PistaTrofeos[]
  avisos: AvisosTrofeos
}

// ── Feedback ──
export type FeedbackCategoria = 'INCIDENCIA' | 'MEJORA' | 'PREGUNTA' | 'OTRO'
export type FeedbackEstado = 'PENDIENTE' | 'RESUELTA' | 'DESCARTADA'

export interface FeedbackDTO {
  categoria: FeedbackCategoria
  mensaje: string
}

export interface FeedbackResponse {
  id: number
  usuario: string | null
  categoria: FeedbackCategoria
  mensaje: string
  estado: FeedbackEstado
  fechaCreacion: string
}

// Config personal del dashboard persistida por usuario en el backend.
// `layout` son items de react-grid-layout; se tipa laxo para no acoplar el DTO.
export interface DashboardConfig {
  layout: unknown[]
  visible: string[]
}

// ── Presupuestos ──
export type PeriodoPresupuesto = 'MENSUAL' | 'SEMANAL'

export interface PartidaResponse {
  id: number
  categoriaId: number | null
  categoriaNombre: string | null
  nombre: string | null
  importe: number
}

export interface PresupuestoResponse {
  id: number
  nombre: string
  periodo: PeriodoPresupuesto
  anio: number
  mes: number
  semana: number | null
  cantidadBase: number
  descontarGastosFijos: boolean
  totalPresupuestado: number
  fechaCreacion: string
  partidas: PartidaResponse[]
}

export interface PartidaDTO {
  categoriaId?: number | null
  nombre?: string | null
  importe: number
}

export interface PresupuestoDTO {
  nombre: string
  periodo: PeriodoPresupuesto
  anio: number
  mes: number
  semana?: number | null
  cantidadBase: number
  descontarGastosFijos: boolean
  partidas: PartidaDTO[]
}

// ── Sección Cuentas: todo lo que se tiene y se debe ──

export type ClaseElemento = 'CORRIENTE' | 'INVERSION' | 'DEUDA'

/** Una fila de Cuentas: "c-12" es una cuenta, "d-3" una deuda, "i-0" las posiciones sin cuenta. */
export interface ElementoPatrimonio {
  clave: string
  id: number | null
  clase: ClaseElemento
  /** null en las posiciones sin cuenta. */
  nombre: string | null
  grupo: string
  plataforma: PlataformaInversion | null
  tipoDeuda: TipoDeuda | null
  acreedor: string | null
  /** Saldo, valor con su efectivo o lo que queda por pagar (en positivo). */
  valor: number
  actualizado: string | null
  oculta: boolean
  /** No suma en el patrimonio. */
  excluida: boolean
  cerradaEl: string | null
}

export interface GrupoCuentas {
  /** La clase en los que trae la app; "g-5" en los del usuario. */
  clave: string
  id: number | null
  nombre: string | null
  deDeudas: boolean
}

export interface PatrimonioActual {
  neto: number
  activos: number
  deudas: number
  grupos: GrupoCuentas[]
  elementos: ElementoPatrimonio[]
}

export type RangoPatrimonio = 'M1' | 'M3' | 'M6' | 'ANIO' | 'A1' | 'TODO'
export type PasoPatrimonio = 'AUTO' | 'MES' | 'TRIMESTRE'

/** Un valor por fecha; null = no se sabe. Nunca se pinta como 0. */
export type ValoresPasados = (number | null)[]

export interface EvolucionPatrimonio {
  inicioPedido: string
  /** Primera fecha en la que se sabe el patrimonio entero. */
  completoDesde: string | null
  /** De qué falta el valor en las fechas sin patrimonio; '' son las posiciones sin cuenta. */
  faltan: string[]
  fechas: string[]
  total: ValoresPasados
  cuentas: ValoresPasados
  inversiones: ValoresPasados
  deudas: ValoresPasados
  grupos: { clave: string; valores: ValoresPasados }[]
  elementos: { clave: string; valores: ValoresPasados }[]
}

export interface CambiosElemento {
  nombre?: string
  oculta?: boolean
  excluida?: boolean
  /** 0 = vuelve al grupo de su tipo. */
  grupoId?: number
  saldoActual?: number
}

export interface ValorMes {
  /** yyyy-MM */
  mes: string
  valor: number | null
}

export interface ValorMesGuardado extends ValorMes {
  /** Ese mes no se apuntó nada: es el último valor de un mes anterior. */
  heredado: boolean
}

export interface DeudaCambio {
  id: number
  tipo: 'PAGO' | 'AJUSTE'
  fecha: string
  /** Lo que cambia lo pendiente: negativo en un pago. */
  importe: number
  cuentaNombre: string | null
}

// ── Huchas ──
export type EstadoHucha = 'CONSEGUIDA' | 'ADELANTADA' | 'EN_PLAZO' | 'EN_RIESGO' | 'FUERA_DE_PLAZO'

export interface Hucha {
  id: number
  cuentaId: number
  cuentaNombre: string
  nombre: string
  imagen: string
  meta: number | null
  /** yyyy-mm */
  fechaMeta: string | null
  aportacionMes: number | null
  /** Gastar de ella baja el avance. */
  bajaAlGastar: boolean
  /** Es el saldo entero de su cuenta. */
  todaLaCuenta: boolean
  archivadaEl: string | null
  guardado: number
  gastado: number
  disponible: number
  /** Lo que cuenta para la meta. */
  avance: number
  falta: number | null
  haceFaltaMes: number | null
  estado: EstadoHucha | null
  mesesDeDiferencia: number | null
}

/** Cuenta corriente abierta, con lo que tiene sin repartir. */
export interface CuentaHuchas {
  id: number
  nombre: string
  saldo: number
  enHuchas: number
  /** Negativo si hay más en huchas que en la cuenta. */
  libre: number
  paraHuchas: boolean
}

export interface ResumenHuchas {
  huchas: Hucha[]
  cuentas: CuentaHuchas[]
  previstoMes: number
  apartadoMes: number
  haceFaltaMes: number
}

export type OrigenHucha = 'INICIAL' | 'ASIGNADO' | 'IMPORTADO' | 'ARCHIVO'

/** Lleva `movimientoId` si es de la hucha, o `transaccionId` si es un movimiento de la cuenta. */
export interface ApunteHucha {
  movimientoId: number | null
  transaccionId: number | null
  fecha: string
  importe: number
  descripcion: string | null
  origen: OrigenHucha | null
  enPresupuesto: boolean
  otraHucha: string | null
  categoria: string | null
}

export interface ActividadHucha {
  saldoInicial: number
  apuntes: ApunteHucha[]
}

export interface MovimientoDeHucha {
  id: number
  huchaId: number
  huchaNombre: string
  fecha: string
  importe: number
  descripcion: string | null
  origen: OrigenHucha
  desde: string | null
}

export interface EditarHuchaDTO {
  nombre: string
  imagen: string
  meta: number | null
  fechaMeta: string | null
  aportacionMes: number | null
  bajaAlGastar: boolean
}

export interface NuevaHucha extends EditarHuchaDTO {
  cuentaId: number
  guardado: number
  /** Ese dinero no estaba en el saldo de la cuenta: se suma. */
  faltaEnElSaldo: boolean
  todaLaCuenta: boolean
}

/** El lado que va a null es lo libre de la cuenta. */
export interface AsignarDineroDTO {
  desdeHuchaId: number | null
  aHuchaId: number | null
  importe: number
  fecha: string
  enPresupuesto: boolean
}
