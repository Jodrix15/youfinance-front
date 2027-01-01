import { api } from './api'
import type {
  CobroDTO,
  PersonaDebe,
  PrestamoDTO,
  PrestamoResponse,
  ActividadHucha,
  AsignarDineroDTO,
  EditarHuchaDTO,
  MovimientoDeHucha,
  NuevaHucha,
  ResumenHuchas,
  ActualizarGasto,
  ActualizarInversionDTO,
  BusquedaMovimientos,
  CambiosElemento,
  ApuntarPagoDTO,
  CambiosMovimiento,
  CandidatoPago,
  SugerenciaPago,
  CategoriaResponse,
  CrearCategoria,
  CrearGasto,
  CuentaDTO,
  CuentaResponse,
  ClasificacionInversion,
  CuentaInversionResponse,
  RendimientoMes,
  RetiradaDTO,
  DistribucionPatrimonioResponse,
  EvolucionPatrimonio,
  FlujoCajaMesResponse,
  GastoCategoriaResponse,
  GrupoCategoria,
  GrupoCuentas,
  OrdenCategorias,
  UsoCategoria,
  GastosFijosMesResponse,
  IngresoCategoriaResponse,
  EvolucionIngresoResponse,
  ResumenIngresosResponse,
  FeedbackDTO,
  FeedbackEstado,
  FeedbackResponse,
  DeudaCambio,
  DeudaDTO,
  DeudaResponse,
  GastoRecurrenteResponse,
  EvolucionRendimiento,
  InversionDTO,
  InversionResponse,
  LoginRequest,
  LoginResponse,
  Movimiento,
  MovimientosPage,
  NuevoPrecioRequest,
  PagoDeudaDTO,
  ParteMovimiento,
  OperacionInversionDTO,
  PasoPatrimonio,
  PreciosInversion,
  PatrimonioActual,
  PresupuestoDTO,
  PresupuestoResponse,
  RecurrentePrecioResponse,
  RangoPatrimonio,
  RangoResponse,
  RegisterRequest,
  ResumenDashboard,
  ResumenDeuda,
  PrecioEncontrado,
  PreciosAutomaticos,
  RendimientoInversion,
  ResumenInversion,
  TransaccionDTO,
  TransaccionResponse,
  UserProfile,
  UpdateProfileRequest,
  ChangePasswordRequest,
  UpdatePreferencesRequest,
  DashboardConfig,
  ValorMes,
  ValorMesGuardado,
  VariacionesInversion,
  TrofeosResponse,
} from '@/types/api'

// ── Auth ──
export const authApi = {
  login: (body: LoginRequest) =>
    api.post<LoginResponse>('/api/auth/login', body).then((r) => r.data),
  register: (body: RegisterRequest) =>
    api.post<LoginResponse>('/api/auth/register', body).then((r) => r.data),
  // Borra la cookie de sesión en el servidor (el JS no puede borrar una httpOnly).
  logout: () => api.post<void>('/api/auth/logout').then((r) => r.data),
}

// ── Perfil / ajustes ──
export const userApi = {
  me: () => api.get<UserProfile>('/api/user/me').then((r) => r.data),
  updateProfile: (body: UpdateProfileRequest) =>
    api.put<UserProfile>('/api/user/me', body).then((r) => r.data),
  changePassword: (body: ChangePasswordRequest) =>
    api.put<void>('/api/user/me/password', body).then((r) => r.data),
  updatePreferences: (body: UpdatePreferencesRequest) =>
    api.put<UserProfile>('/api/user/me/preferences', body).then((r) => r.data),
  // Config del dashboard. El backend devuelve cuerpo vacío si el usuario no tiene
  // config guardada; lo normalizamos a null para que el front use los defaults.
  getDashboard: () =>
    api
      .get<DashboardConfig | ''>('/api/user/me/dashboard')
      .then((r) => (r.data ? (r.data as DashboardConfig) : null)),
  updateDashboard: (body: DashboardConfig) =>
    api.put<DashboardConfig>('/api/user/me/dashboard', body).then((r) => r.data),
}

// ── Recursos ──
export const financeApi = {
  cuentas: () => api.get<CuentaResponse[]>('/api/cuenta').then((r) => r.data),
  crearCuenta: (body: CuentaDTO) =>
    api.post<CuentaResponse>('/api/cuenta', body).then((r) => r.data),
  actualizarCuenta: (id: number, body: CuentaDTO) =>
    api.put<CuentaResponse>(`/api/cuenta/${id}`, body).then((r) => r.data),
  eliminarCuenta: (id: number) =>
    api.delete<void>(`/api/cuenta/${id}`).then((r) => r.data),
  /** `destinoId` es la cuenta a la que pasa el saldo; sin él, el saldo tiene que ser 0. */
  cerrarCuenta: (id: number, destinoId: number | null) =>
    api.post<CuentaResponse>(`/api/cuenta/${id}/cierre`, { cuentaDestinoId: destinoId }).then((r) => r.data),
  reabrirCuenta: (id: number) =>
    api.delete<CuentaResponse>(`/api/cuenta/${id}/cierre`).then((r) => r.data),
  patrimonio: () => api.get<PatrimonioActual>('/api/patrimonio').then((r) => r.data),
  /** `solo` = claves de lo que se mira; vacío = todo lo que cuenta en el patrimonio. */
  patrimonioEvolucion: (rango: RangoPatrimonio, paso: PasoPatrimonio, solo: string[]) =>
    api
      .get<EvolucionPatrimonio>('/api/patrimonio/evolucion', {
        params: { rango, paso, solo: solo.length ? solo.join(',') : undefined },
      })
      .then((r) => r.data),
  cambiarElemento: (clave: string, body: CambiosElemento) =>
    api.patch<void>(`/api/patrimonio/elementos/${clave}`, body).then((r) => r.data),
  valoresPorMes: (clave: string) =>
    api.get<ValorMesGuardado[]>(`/api/patrimonio/elementos/${clave}/valores`).then((r) => r.data),
  corregirValores: (clave: string, meses: ValorMes[]) =>
    api.put<ValorMesGuardado[]>(`/api/patrimonio/elementos/${clave}/valores`, { meses }).then((r) => r.data),
  crearGrupo: (nombre: string, deDeudas: boolean) =>
    api.post<GrupoCuentas>('/api/patrimonio/grupos', { nombre, deDeudas }).then((r) => r.data),
  renombrarGrupo: (id: number, nombre: string, deDeudas: boolean) =>
    api.put<GrupoCuentas>(`/api/patrimonio/grupos/${id}`, { nombre, deDeudas }).then((r) => r.data),
  borrarGrupo: (id: number) => api.delete<void>(`/api/patrimonio/grupos/${id}`).then((r) => r.data),
  cambiosDeuda: (id: number) =>
    api.get<DeudaCambio[]>(`/api/deuda/${id}/cambios`).then((r) => r.data),
  transacciones: (cuentaId: number) =>
    api
      .get<TransaccionResponse[]>(`/api/cuenta/${cuentaId}/transacciones`)
      .then((r) => r.data),
  // Todos los movimientos en una sola consulta (para agregados/KPIs).
  movimientos: () =>
    api.get<Movimiento[]>('/api/transacciones/todas').then((r) => r.data),
  // Histórico global paginado/filtrado/ordenado (server-side).
  movimientosPaginados: (params: BusquedaMovimientos) =>
    api
      .get<MovimientosPage>('/api/transacciones', {
        // Las listas van separadas por comas; axios las mandaría como `tipo[]=`.
        params: Object.fromEntries(
          Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') || undefined : v]),
        ),
      })
      .then((r) => r.data),
  crearTransaccion: (cuentaId: number, body: TransaccionDTO) =>
    api
      .post<TransaccionResponse>(`/api/cuenta/${cuentaId}/transacciones`, body)
      .then((r) => r.data),
  actualizarTransaccion: (cuentaId: number, id: number, body: TransaccionDTO) =>
    api
      .put<TransaccionResponse>(`/api/cuenta/${cuentaId}/transacciones/${id}`, body)
      .then((r) => r.data),
  // Uno o varios movimientos a la vez: el back los cambia todos o ninguno.
  editarMovimientos: (ids: number[], cambios: CambiosMovimiento) =>
    api.patch<void>('/api/transacciones', { ids, ...cambios }).then((r) => r.data),
  // Lo cambia por varios que suman lo mismo, cada uno con su categoría.
  partirMovimiento: (id: number, partes: ParteMovimiento[]) =>
    api.post<void>(`/api/transacciones/${id}/partes`, { partes }).then((r) => r.data),
  borrarMovimientos: (ids: number[]) =>
    api.post<void>('/api/transacciones/borrado', { ids }).then((r) => r.data),
  inversiones: () => api.get<InversionResponse[]>('/api/inversion').then((r) => r.data),
  // Totales calculados en el backend (una sola llamada; evita recalcular en el front).
  inversionResumen: () =>
    api.get<ResumenInversion>('/api/inversion/resumen').then((r) => r.data),
  crearInversion: (body: InversionDTO) =>
    api.post<InversionResponse>('/api/inversion', body).then((r) => r.data),
  actualizarInversion: (id: number, body: ActualizarInversionDTO) =>
    api.put<InversionResponse>(`/api/inversion/${id}`, body).then((r) => r.data),
  eliminarInversion: (id: number) =>
    api.delete<void>(`/api/inversion/${id}`).then((r) => r.data),
  /** Devuelve undefined si se ha vendido entera: la posición deja de existir. */
  operarInversion: (id: number, body: OperacionInversionDTO) =>
    api.post<InversionResponse | ''>(`/api/inversion/${id}/operaciones`, body).then((r) => r.data || undefined),
  /** `cuentas` = ids de las que se miran (0, sin cuenta); vacío = todas. */
  variacionesInversion: (rango: RangoPatrimonio, cuentas: number[]) =>
    api
      .get<VariacionesInversion>('/api/inversion/variaciones', {
        params: { rango, cuentas: cuentas.length ? cuentas.join(',') : undefined },
      })
      .then((r) => r.data),
  preciosInversion: (id: number, rango: RangoPatrimonio) =>
    api.get<PreciosInversion>(`/api/inversion/${id}/precios`, { params: { rango } }).then((r) => r.data),
  clasificarInversion: (id: number, body: ClasificacionInversion) =>
    api.put<InversionResponse>(`/api/inversion/${id}/clasificacion`, body).then((r) => r.data),
  preciosAutomaticos: () => api.post<PreciosAutomaticos>('/api/inversion/precios-automaticos').then((r) => r.data),
  precioEncontrado: (codigo: string) =>
    api.get<PrecioEncontrado>('/api/inversion/precio-encontrado', { params: { codigo } }).then((r) => r.data),
  /** `anio` null = el total de todo. `cuentas`, como en las variaciones. */
  rendimientoInversion: (anio: number | null, cuentas: number[]) =>
    api
      .get<RendimientoInversion>('/api/inversion/rendimiento', {
        params: { anio: anio ?? undefined, cuentas: cuentas.length ? cuentas.join(',') : undefined },
      })
      .then((r) => r.data),
  evolucionRendimiento: (rango: RangoPatrimonio, cuentas: number[]) =>
    api
      .get<EvolucionRendimiento>('/api/inversion/rendimiento/evolucion', {
        params: { rango, cuentas: cuentas.length ? cuentas.join(',') : undefined },
      })
      .then((r) => r.data),
  asignarCuentaInversion: (id: number, cuentaId: number | null) =>
    api.put<InversionResponse>(`/api/inversion/${id}/cuenta`, { cuentaId }).then((r) => r.data),
  repartirInversion: (id: number, tramos: { cuentaId: number; nombre?: string; importe: number }[]) =>
    api
      .post<InversionResponse[]>(`/api/inversion/${id}/reparto`, { tramos })
      .then((r) => r.data),
  cuentasInversion: () =>
    api.get<CuentaInversionResponse[]>('/api/inversion/cuentas').then((r) => r.data),
  cuentaInversion: (cuentaId: number) =>
    api.get<CuentaInversionResponse>(`/api/inversion/cuentas/${cuentaId}`).then((r) => r.data),
  rendimientosCuenta: (cuentaId: number) =>
    api
      .get<RendimientoMes[]>(`/api/inversion/cuentas/${cuentaId}/rendimientos`)
      .then((r) => r.data),
  retirarDeCuenta: (cuentaId: number, body: RetiradaDTO) =>
    api.post<void>(`/api/inversion/cuentas/${cuentaId}/retirada`, body).then((r) => r.data),
  deudas: () => api.get<DeudaResponse[]>('/api/deuda').then((r) => r.data),
  deudaResumen: () => api.get<ResumenDeuda>('/api/deuda/resumen').then((r) => r.data),
  crearDeuda: (body: DeudaDTO) =>
    api.post<DeudaResponse>('/api/deuda', body).then((r) => r.data),
  actualizarDeuda: (id: number, body: DeudaDTO) =>
    api.put<DeudaResponse>(`/api/deuda/${id}`, body).then((r) => r.data),
  pagarDeuda: (id: number, body: PagoDeudaDTO) =>
    api.post<DeudaResponse>(`/api/deuda/${id}/pago`, body).then((r) => r.data),
  eliminarDeuda: (id: number) =>
    api.delete<void>(`/api/deuda/${id}`).then((r) => r.data),
  recurrentes: () =>
    api.get<GastoRecurrenteResponse[]>('/api/recurrente').then((r) => r.data),
  crearRecurrente: (body: CrearGasto) =>
    api.post<GastoRecurrenteResponse>('/api/recurrente', body).then((r) => r.data),
  actualizarRecurrente: (id: number, body: ActualizarGasto) =>
    api.put<GastoRecurrenteResponse>(`/api/recurrente/${id}`, body).then((r) => r.data),
  nuevoPrecioRecurrente: (id: number, body: NuevoPrecioRequest) =>
    api
      .patch<RecurrentePrecioResponse>(`/api/recurrente/${id}/precio`, body)
      .then((r) => r.data),
  // Pagos de un recurrente; el mes va como '2026-11'.
  apuntarPagoRecurrente: (id: number, body: ApuntarPagoDTO) =>
    api.post<GastoRecurrenteResponse>(`/api/recurrente/${id}/pagos`, body).then((r) => r.data),
  enlazarPagoRecurrente: (id: number, mes: string, transaccionId: number) =>
    api
      .put<GastoRecurrenteResponse>(`/api/recurrente/${id}/pagos/${mes}`, { transaccionId })
      .then((r) => r.data),
  /** Con `transaccionId`, solo ese movimiento (un pago partido tiene varios). */
  desenlazarPagoRecurrente: (id: number, mes: string, transaccionId?: number) =>
    api.delete<void>(`/api/recurrente/${id}/pagos/${mes}`, { params: { transaccionId } }).then((r) => r.data),
  candidatosPagoRecurrente: (id: number, mes: string) =>
    api.get<CandidatoPago[]>(`/api/recurrente/${id}/pagos/${mes}/candidatos`).then((r) => r.data),
  sugerenciasPagos: (mes: string) =>
    api.get<SugerenciaPago[]>('/api/recurrente/sugerencias', { params: { mes } }).then((r) => r.data),
  removeRecurrente: (id: number) =>
    api.delete<void>(`/api/recurrente/${id}`).then((r) => r.data),
  categorias: () => api.get<CategoriaResponse[]>('/api/categoria').then((r) => r.data),
  crearCategoria: (body: CrearCategoria) =>
    api.post<CategoriaResponse>('/api/categoria', body).then((r) => r.data),
  actualizarCategoria: (id: number, body: CrearCategoria) =>
    api.put<CategoriaResponse>(`/api/categoria/${id}`, body).then((r) => r.data),
  /** Con destinoId, lo que usa la categoría pasa antes a esa otra. */
  eliminarCategoria: (id: number, destinoId?: number) =>
    api.delete<void>(`/api/categoria/${id}`, { params: { destinoId } }).then((r) => r.data),
  usosCategorias: () => api.get<UsoCategoria[]>('/api/categoria/usos').then((r) => r.data),
  ordenarCategorias: (body: OrdenCategorias) =>
    api.put<void>('/api/categoria/orden', body).then((r) => r.data),
  gruposCategorias: () => api.get<GrupoCategoria[]>('/api/categoria/grupos').then((r) => r.data),
  crearGrupoCategorias: (body: Omit<GrupoCategoria, 'id'>) =>
    api.post<GrupoCategoria>('/api/categoria/grupos', body).then((r) => r.data),
  actualizarGrupoCategorias: ({ id, ...body }: GrupoCategoria) =>
    api.put<GrupoCategoria>(`/api/categoria/grupos/${id}`, body).then((r) => r.data),
  eliminarGrupoCategorias: (id: number) =>
    api.delete<void>(`/api/categoria/grupos/${id}`).then((r) => r.data),
  distribucionPatrimonio: () =>
    api
      .get<DistribucionPatrimonioResponse[]>('/api/dashboard/distribucion-patrimonio')
      .then((r) => r.data),
  // Todas las cifras de la tarjeta de resumen en una sola petición.
  dashboardResumen: () =>
    api.get<ResumenDashboard>('/api/dashboard/resumen').then((r) => r.data),
  flujoCaja: (anio: number) =>
    api
      .get<FlujoCajaMesResponse[]>('/api/dashboard/flujo-caja', { params: { anio } })
      .then((r) => r.data),
  gastosCategoria: (params?: { anio?: number; mes?: number }) =>
    api
      .get<GastoCategoriaResponse[]>('/api/dashboard/gastos-categoria', { params })
      .then((r) => r.data),
  gastosFijosMes: (anio: number, mes: number) =>
    api
      .get<GastosFijosMesResponse>('/api/dashboard/gastos-fijos', { params: { anio, mes } })
      .then((r) => r.data),
  ingresosResumen: (params?: { anio?: number; mes?: number }) =>
    api
      .get<ResumenIngresosResponse>('/api/ingresos/resumen', { params })
      .then((r) => r.data),
  ingresosPorCategoria: (params?: { anio?: number; mes?: number }) =>
    api
      .get<IngresoCategoriaResponse[]>('/api/ingresos/por-categoria', { params })
      .then((r) => r.data),
  ingresosEvolucion: () =>
    api
      .get<EvolucionIngresoResponse[]>('/api/ingresos/evolucion')
      .then((r) => r.data),
  trofeos: () => api.get<TrofeosResponse>('/api/trofeos').then((r) => r.data),
  avisosVistos: (body: { trofeos: string[]; nivel: number }) =>
    api.post<void>('/api/trofeos/vistos', body).then((r) => r.data),
  rango: () => api.get<RangoResponse>('/api/rango').then((r) => r.data),
  enviarFeedback: (body: FeedbackDTO) =>
    api.post<FeedbackResponse>('/api/feedback', body).then((r) => r.data),
  // Gestión (admin)
  listarFeedback: () =>
    api.get<FeedbackResponse[]>('/api/feedback').then((r) => r.data),
  actualizarEstadoFeedback: (id: number, estado: FeedbackEstado) =>
    api
      .patch<FeedbackResponse>(`/api/feedback/${id}/estado`, { estado })
      .then((r) => r.data),
  presupuestos: () =>
    api.get<PresupuestoResponse[]>('/api/presupuesto').then((r) => r.data),
  crearPresupuesto: (body: PresupuestoDTO) =>
    api.post<PresupuestoResponse>('/api/presupuesto', body).then((r) => r.data),
  actualizarPresupuesto: (id: number, body: PresupuestoDTO) =>
    api.put<PresupuestoResponse>(`/api/presupuesto/${id}`, body).then((r) => r.data),
  eliminarPresupuesto: (id: number) =>
    api.delete<void>(`/api/presupuesto/${id}`).then((r) => r.data),
}

// ── Huchas ──
const nada = (r: { data: void }) => r.data
export const huchasApi = {
  resumen: () => api.get<ResumenHuchas>('/api/hucha').then((r) => r.data),
  actividad: (id: number) => api.get<ActividadHucha>(`/api/hucha/${id}/actividad`).then((r) => r.data),
  deCuenta: (cuentaId: number) =>
    api.get<MovimientoDeHucha[]>(`/api/hucha/cuenta/${cuentaId}/movimientos`).then((r) => r.data),
  crear: (huchas: NuevaHucha[]) => api.post<ResumenHuchas>('/api/hucha', { huchas }).then((r) => r.data),
  editar: (id: number, body: EditarHuchaDTO) => api.put<void>(`/api/hucha/${id}`, body).then(nada),
  borrar: (id: number) => api.delete<void>(`/api/hucha/${id}`).then(nada),
  ordenar: (ids: number[]) => api.put<void>('/api/hucha/orden', { ids }).then(nada),
  archivar: (id: number) => api.post<void>(`/api/hucha/${id}/archivo`).then(nada),
  recuperar: (id: number) => api.delete<void>(`/api/hucha/${id}/archivo`).then(nada),
  asignar: (body: AsignarDineroDTO) => api.post<void>('/api/hucha/asignacion', body).then(nada),
  borrarMovimiento: (id: number) => api.delete<void>(`/api/hucha/movimiento/${id}`).then(nada),
  usarCuenta: (cuentaId: number, paraHuchas: boolean) =>
    api.put<void>(`/api/hucha/cuenta/${cuentaId}`, { paraHuchas }).then(nada),
}

// ── Me deben ──
export const prestamosApi = {
  todos: () => api.get<PrestamoResponse[]>('/api/prestamo').then((r) => r.data),
  crear: (body: PrestamoDTO) => api.post<PrestamoResponse>('/api/prestamo', body).then((r) => r.data),
  editar: (id: number, body: PrestamoDTO) => api.put<PrestamoResponse>(`/api/prestamo/${id}`, body).then((r) => r.data),
  borrar: (id: number) => api.delete<void>(`/api/prestamo/${id}`).then(nada),
  cobrar: (id: number, body: CobroDTO) => api.post<PrestamoResponse>(`/api/prestamo/${id}/cobro`, body).then((r) => r.data),
  soltarCobro: (id: number, transaccionId: number) =>
    api.delete<PrestamoResponse>(`/api/prestamo/${id}/cobro/${transaccionId}`).then((r) => r.data),
  perder: (id: number, perdido: boolean) =>
    api.request<PrestamoResponse>({ method: perdido ? 'post' : 'delete', url: `/api/prestamo/${id}/perdido` }).then((r) => r.data),
  repartir: (transaccionId: number, personas: PersonaDebe[]) =>
    api.post<void>(`/api/transacciones/${transaccionId}/prestamos`, { personas }).then(nada),
}
