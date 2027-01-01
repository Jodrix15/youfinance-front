import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { financeApi, huchasApi, prestamosApi, userApi } from '@/lib/finance'
import { readRangoCache, writeRangoCache } from '@/lib/rangoCache'
import { useAuth } from '@/context/AuthContext'
import type {
  ActualizarGasto,
  ActualizarInversionDTO,
  BusquedaMovimientos,
  CambiosElemento,
  ApuntarPagoDTO,
  CambiosMovimiento,
  CategoriaResponse,
  CrearCategoria,
  CrearGasto,
  CuentaDTO,
  CuentaResponse,
  DashboardConfig,
  FeedbackDTO,
  FeedbackEstado,
  DeudaDTO,
  DeudaResponse,
  CobroDTO,
  EditarHuchaDTO,
  PersonaDebe,
  PrestamoDTO,
  GastoRecurrenteResponse,
  GrupoCategoria,
  ClasificacionInversion,
  InversionDTO,
  InversionResponse,
  Movimiento,
  MovimientosPage,
  RetiradaDTO,
  NuevoPrecioRequest,
  OrdenCategorias,
  PagoDeudaDTO,
  ParteMovimiento,
  OperacionInversionDTO,
  PasoPatrimonio,
  PresupuestoDTO,
  RangoPatrimonio,
  TransaccionDTO,
  ValorMes,
} from '@/types/api'


export function useCuentas() {
  return useQuery({ queryKey: ['cuentas'], queryFn: financeApi.cuentas })
}

const abiertas = (l: CuentaResponse[]) => l.filter((c) => !c.cerradaEl)

/** Las que admiten movimientos: para los formularios. */
export function useCuentasAbiertas() {
  return useQuery({ queryKey: ['cuentas'], queryFn: financeApi.cuentas, select: abiertas })
}

type QC = ReturnType<typeof useQueryClient>

/**
 * Lo que cambia cuando se mueve efectivo de una cuenta de inversión
 * (aportar desde efectivo, retirar): saldos, movimientos y tarjetas.
 */
function invalidarEfectivo(qc: QC) {
  qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
  qc.invalidateQueries({ queryKey: ['cuentas'] })
  qc.invalidateQueries({ queryKey: ['transacciones'] })
  qc.invalidateQueries({ queryKey: ['movimientos'] })
  qc.invalidateQueries({ queryKey: ['movimientosPaginados'] })
}

/** Todo lo que se calcula a partir del patrimonio: dashboard, histórico, trofeos y rango. */
export function invalidarPatrimonio(qc: QC) {
  qc.invalidateQueries({ queryKey: ['patrimonio'] })
  qc.invalidateQueries({ queryKey: ['preciosInversion'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['trofeos'] })
  qc.invalidateQueries({ queryKey: ['rango'] })
}

/** Lo que cambia al añadir, editar o borrar movimientos de una cuenta. */
export function invalidarMovimientos(qc: QC) {
  invalidarEfectivo(qc)
  qc.invalidateQueries({ queryKey: ['huchas'] })
  qc.invalidateQueries({ queryKey: ['prestamos'] })
  // Un movimiento puede ser el pago de un recurrente.
  qc.invalidateQueries({ queryKey: ['recurrentes'] })
  qc.invalidateQueries({ queryKey: ['inversionResumen'] })
  qc.invalidateQueries({ queryKey: ['ingresos'] })
  invalidarPatrimonio(qc)
}

// Cuentas de inversión con los totales de sus posiciones (tarjetas).
export function useCuentasInversion() {
  return useQuery({ queryKey: ['cuentasInversion'], queryFn: financeApi.cuentasInversion })
}

export function useCuentaInversion(cuentaId: number) {
  return useQuery({
    queryKey: ['cuentasInversion', cuentaId],
    queryFn: () => financeApi.cuentaInversion(cuentaId),
    enabled: !!cuentaId,
  })
}

// Ingresos de la cuenta por mes (últimos 12, huecos a cero).
export function useRendimientosCuenta(cuentaId: number) {
  return useQuery({
    queryKey: ['cuentasInversion', cuentaId, 'rendimientos'],
    queryFn: () => financeApi.rendimientosCuenta(cuentaId),
    enabled: !!cuentaId,
  })
}

export function useActualizarCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & CuentaDTO) => financeApi.actualizarCuenta(id, body),
    onSuccess: () => {
      invalidarEfectivo(qc)
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      invalidarPatrimonio(qc)
    },
  })
}

/** Reparte una posición entre cuentas de inversión (no mueve efectivo). */
export function useRepartirInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, tramos }: { id: number; tramos: { cuentaId: number; nombre?: string; importe: number }[] }) =>
      financeApi.repartirInversion(id, tramos),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useAsignarCuentaInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, cuentaId }: { id: number; cuentaId: number | null }) =>
      financeApi.asignarCuentaInversion(id, cuentaId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useRetirarDeCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cuentaId, ...body }: { cuentaId: number } & RetiradaDTO) =>
      financeApi.retirarDeCuenta(cuentaId, body),
    onSuccess: () => {
      invalidarEfectivo(qc)
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useInversiones() {
  return useQuery({ queryKey: ['inversiones'], queryFn: financeApi.inversiones })
}

// Totales de inversión calculados en el backend (una sola llamada a /resumen).
export function useInversionTotales() {
  const q = useQuery({
    queryKey: ['inversionResumen'],
    queryFn: financeApi.inversionResumen,
  })
  return {
    importeTotal: q.data?.importeTotal ?? 0,
    aportadoTotal: q.data?.capitalAportadoTotal ?? 0,
    plusvaliaTotal: q.data?.plusvaliaTotal ?? 0,
    porcentajeTotal: q.data?.porcentajeTotal ?? 0,
    efectivoTotal: q.data?.efectivoTotal ?? 0,
    valorTotal: q.data?.valorTotal ?? 0,
    rendimientos12m: q.data?.rendimientos12m ?? 0,
    isLoading: q.isLoading,
  }
}

// Resumen de deudas (KPIs) calculado en el backend.
export function useResumenDeuda() {
  return useQuery({ queryKey: ['deudaResumen'], queryFn: financeApi.deudaResumen })
}

export function useDeudas() {
  return useQuery({ queryKey: ['deudas'], queryFn: financeApi.deudas })
}

export function useRecurrentes() {
  return useQuery({ queryKey: ['recurrentes'], queryFn: financeApi.recurrentes })
}

export function useCategorias() {
  // Cambian poco y las mutaciones ya las invalidan: se reutilizan 5 minutos.
  return useQuery({
    queryKey: ['categorias'],
    queryFn: financeApi.categorias,
    staleTime: 5 * 60_000,
  })
}

// Config del dashboard del usuario autenticado. Se namespacea por username para
// que al cambiar de sesión no se reutilice la config cacheada de otro usuario.
export function useDashboardConfig(username?: string) {
  return useQuery({
    queryKey: ['dashboardConfig', username ?? null],
    queryFn: userApi.getDashboard,
    // No consultamos hasta conocer al usuario autenticado.
    enabled: !!username,
  })
}

export function useGuardarDashboardConfig() {
  return useMutation({
    mutationFn: (body: DashboardConfig) => userApi.updateDashboard(body),
  })
}

export function useMovimientos() {
  return useQuery({ queryKey: ['movimientos'], queryFn: financeApi.movimientos })
}

// Trofeos del usuario. El backend apunta los recién conseguidos al pedirlos.
export function useTrofeos() {
  return useQuery({ queryKey: ['trofeos'], queryFn: financeApi.trofeos })
}

/** Dar por visto lo que se acaba de enseñar, para que no vuelva a salir en ningún dispositivo. */
export function useAvisosVistos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: financeApi.avisosVistos,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trofeos'] }),
  })
}

// Rango del usuario y progreso XP (para la barra lateral). Usa el último valor
// cacheado como placeholder para que al refrescar no pestañee. Tanto la clave de
// la query como la de localStorage llevan el username, de modo que el placeholder
// nunca puede ser el de otra cuenta.
export function useRango() {
  const { user } = useAuth()
  const username = user?.username
  return useQuery({
    queryKey: ['rango', username],
    queryFn: async () => {
      const data = await financeApi.rango()
      writeRangoCache(username, data)
      return data
    },
    placeholderData: () => readRangoCache(username),
    staleTime: 60_000,
  })
}

export function useEnviarFeedback() {
  return useMutation({
    mutationFn: (body: FeedbackDTO) => financeApi.enviarFeedback(body),
  })
}

// ── Gestión de feedback (admin) ──
export function useFeedbackList() {
  return useQuery({ queryKey: ['feedback'], queryFn: financeApi.listarFeedback })
}

export function useActualizarEstadoFeedback() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: FeedbackEstado }) =>
      financeApi.actualizarEstadoFeedback(id, estado),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['feedback'] }),
  })
}

export function useMovimientosPaginados(params: BusquedaMovimientos, enabled = true) {
  return useQuery({
    queryKey: ['movimientosPaginados', params],
    queryFn: () => financeApi.movimientosPaginados(params),
    enabled,
    placeholderData: keepPreviousData,
  })
}

// Reparto del patrimonio (cuentas + inversiones por categoría, sin deudas),
// calculado en el backend.
export function useDistribucionPatrimonio() {
  return useQuery({
    queryKey: ['dashboard', 'distribucionPatrimonio'],
    queryFn: financeApi.distribucionPatrimonio,
  })
}

// Flujo de caja mensual del año (ingresos/gastos por mes), del backend.
export function useFlujoCaja(anio: number) {
  return useQuery({
    queryKey: ['dashboard', 'flujoCaja', anio],
    queryFn: () => financeApi.flujoCaja(anio),
    placeholderData: keepPreviousData,
  })
}

// Total gastado por categoría del periodo, del backend. Sin año ni mes,
// devuelve el histórico completo.
export function useGastosCategoria(params?: { anio?: number; mes?: number }) {
  return useQuery({
    queryKey: ['dashboard', 'gastosCategoria', params?.anio ?? null, params?.mes ?? null],
    queryFn: () => financeApi.gastosCategoria(params),
    placeholderData: keepPreviousData,
  })
}

// Resumen de ingresos por familia (Activo/Pasivo/Inversión) del periodo.
export function useIngresosResumen(params?: { anio?: number; mes?: number }) {
  return useQuery({
    queryKey: ['ingresos', 'resumen', params?.anio ?? null, params?.mes ?? null],
    queryFn: () => financeApi.ingresosResumen(params),
    placeholderData: keepPreviousData,
  })
}

// Total de ingresos por categoría del periodo.
export function useIngresosPorCategoria(params?: { anio?: number; mes?: number }) {
  return useQuery({
    queryKey: ['ingresos', 'porCategoria', params?.anio ?? null, params?.mes ?? null],
    queryFn: () => financeApi.ingresosPorCategoria(params),
    placeholderData: keepPreviousData,
  })
}

// Serie mensual de ingresos totales (para la curva de evolución).
export function useIngresosEvolucion() {
  return useQuery({
    queryKey: ['ingresos', 'evolucion'],
    queryFn: financeApi.ingresosEvolucion,
  })
}

// Gasto fijo que vence en un mes concreto, calculado en el backend.
export function useGastosFijosMes(anio: number, mes: number) {
  return useQuery({
    queryKey: ['dashboard', 'gastosFijos', anio, mes],
    queryFn: () => financeApi.gastosFijosMes(anio, mes),
    placeholderData: keepPreviousData,
  })
}

// KPIs del dashboard calculados en el backend, en una sola petición.
export function useResumenDashboard() {
  return useQuery({
    queryKey: ['dashboard', 'resumen'],
    queryFn: financeApi.dashboardResumen,
  })
}

// ── Presupuestos ──
export function usePresupuestos() {
  return useQuery({ queryKey: ['presupuestos'], queryFn: financeApi.presupuestos })
}

export function useCrearPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: PresupuestoDTO) => financeApi.crearPresupuesto(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presupuestos'] })
      qc.invalidateQueries({ queryKey: ['trofeos'] })
      qc.invalidateQueries({ queryKey: ['rango'] })
    },
  })
}

export function useActualizarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & PresupuestoDTO) =>
      financeApi.actualizarPresupuesto(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['presupuestos'] }),
  })
}

export function useEliminarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.eliminarPresupuesto(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['presupuestos'] }),
  })
}

export function useTransacciones(cuentaId: number) {
  return useQuery({
    queryKey: ['transacciones', cuentaId],
    queryFn: () => financeApi.transacciones(cuentaId),
    enabled: !!cuentaId,
  })
}

export function useCrearCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CuentaDTO) => financeApi.crearCuenta(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cuentas'] })
      qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useEliminarCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.eliminarCuenta(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cuentas'] })
      qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

// ── Mutaciones ──
export function useCrearTransaccion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cuentaId, ...body }: { cuentaId: number } & TransaccionDTO) =>
      financeApi.crearTransaccion(cuentaId, body),
    onSuccess: () => invalidarMovimientos(qc),
  })
}

/**
 * Cambia campos sueltos de uno o varios movimientos. `vista` adelanta en la lista
 * cómo queda cada uno, para no ver el valor antiguo mientras responde el back.
 */
export function useEditarMovimientos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, cambios }: {
      ids: number[]
      cambios: CambiosMovimiento
      vista?: (m: Movimiento) => Partial<Movimiento>
    }) => financeApi.editarMovimientos(ids, cambios),
    onMutate: async ({ ids, vista }) => {
      if (!vista) return
      await qc.cancelQueries({ queryKey: ['movimientosPaginados'] })
      const antes = qc.getQueriesData<MovimientosPage>({ queryKey: ['movimientosPaginados'] })
      qc.setQueriesData<MovimientosPage>({ queryKey: ['movimientosPaginados'] }, (p) =>
        p && {
          ...p,
          contenido: p.contenido.map((m) => (ids.includes(m.id) ? { ...m, ...vista(m) } : m)),
        },
      )
      return { antes }
    },
    onError: (_err, _v, ctx) => ctx?.antes.forEach(([clave, datos]) => qc.setQueryData(clave, datos)),
    onSettled: () => invalidarMovimientos(qc),
  })
}

export function usePartirMovimiento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, partes }: { id: number; partes: ParteMovimiento[] }) =>
      financeApi.partirMovimiento(id, partes),
    onSuccess: () => invalidarMovimientos(qc),
  })
}

export function useBorrarMovimientos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) => financeApi.borrarMovimientos(ids),
    onSettled: () => invalidarMovimientos(qc),
  })
}

export function useActualizarTransaccion() {
  const qc = useQueryClient()
  return useMutation({
    // `cuentaId` es la cuenta en la que está; `cuentaNuevaId`, a la que se cambia.
    mutationFn: ({ cuentaId, id, cuentaNuevaId, ...body }: {
      cuentaId: number
      id: number
      cuentaNuevaId?: number
    } & Omit<TransaccionDTO, 'cuentaId'>) =>
      financeApi.actualizarTransaccion(cuentaId, id, { ...body, cuentaId: cuentaNuevaId }),
    onSuccess: () => invalidarMovimientos(qc),
  })
}
export function useCrearInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: InversionDTO) => financeApi.crearInversion(body),
    onSuccess: () => {
      // Puede traer un ISIN nuevo del que pedir el precio.
      qc.invalidateQueries({ queryKey: ['preciosAutomaticos'] })
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarEfectivo(qc)
      invalidarPatrimonio(qc)
    },
  })
}

export function useActualizarInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & ActualizarInversionDTO) =>
      financeApi.actualizarInversion(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['preciosAutomaticos'] })
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarEfectivo(qc)
      invalidarPatrimonio(qc)
    },
  })
}

/** Comprar, vender, aportar o retirar. */
export function useOperarInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & OperacionInversionDTO) =>
      financeApi.operarInversion(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarEfectivo(qc)
      invalidarPatrimonio(qc)
    },
  })
}

export function useVariacionesInversion(rango: RangoPatrimonio, cuentas: number[]) {
  return useQuery({
    queryKey: ['preciosInversion', 'variaciones', rango, cuentas],
    queryFn: () => financeApi.variacionesInversion(rango, cuentas),
    placeholderData: keepPreviousData,
  })
}

// Con los precios: cambian a la vez que ellos.
export function useRendimientoInversion(anio: number | null, cuentas: number[], activa = true) {
  return useQuery({
    queryKey: ['preciosInversion', 'rendimiento', anio, cuentas],
    queryFn: () => financeApi.rendimientoInversion(anio, cuentas),
    placeholderData: keepPreviousData,
    enabled: activa,
  })
}

/** Pide los precios que falten al abrir Inversiones; si cambia alguno, refresca los importes. */
export function usePreciosAutomaticos() {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['preciosAutomaticos'],
    queryFn: async () => {
      const r = await financeApi.preciosAutomaticos()
      if (r?.actualizadas) {
        qc.invalidateQueries({ queryKey: ['inversiones'] })
        qc.invalidateQueries({ queryKey: ['cuentasInversion'] })
        qc.invalidateQueries({ queryKey: ['inversionResumen'] })
        invalidarPatrimonio(qc)
      }
      return r ?? null
    },
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
}

/** Solo con el ISIN completo: las consultas al proveedor están contadas. */
export function usePrecioEncontrado(codigo: string, activa: boolean) {
  return useQuery({
    queryKey: ['precioEncontrado', codigo],
    queryFn: () => financeApi.precioEncontrado(codigo),
    enabled: activa,
    staleTime: 60 * 60 * 1000,
    retry: false,
  })
}

export function useEvolucionRendimiento(rango: RangoPatrimonio, cuentas: number[]) {
  return useQuery({
    queryKey: ['preciosInversion', 'rendimiento', 'evolucion', rango, cuentas],
    queryFn: () => financeApi.evolucionRendimiento(rango, cuentas),
    placeholderData: keepPreviousData,
  })
}

/** Divisa, zona y sector: no cambia ningún importe. */
export function useClasificarInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & ClasificacionInversion) => financeApi.clasificarInversion(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inversiones'] }),
  })
}

export function usePreciosInversion(id: number, rango: RangoPatrimonio, activa: boolean) {
  return useQuery({
    queryKey: ['preciosInversion', id, rango],
    queryFn: () => financeApi.preciosInversion(id, rango),
    enabled: activa,
  })
}

export function useEliminarInversion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.eliminarInversion(id),
    // Borrado optimista: quitamos la inversión de la lista al instante y la
    // restauramos si la API falla.
    onMutate: async (id: number) => {
      await qc.cancelQueries({ queryKey: ['inversiones'] })
      const prev = qc.getQueryData<InversionResponse[]>(['inversiones'])
      qc.setQueryData<InversionResponse[]>(['inversiones'], (old) =>
        (old ?? []).filter((i) => i.id !== id),
      )
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(['inversiones'], ctx.prev)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['inversiones'] })
      qc.invalidateQueries({ queryKey: ['inversionResumen'] })
      invalidarEfectivo(qc)
      invalidarPatrimonio(qc)
    },
  })
}

export function useCrearCategoria() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CrearCategoria) => financeApi.crearCategoria(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categorias'] }),
  })
}

/** El nombre, el color y la familia de las categorías salen en todas estas vistas. */
function invalidarCategorias(qc: QC) {
  for (const clave of [
    'categorias',
    'movimientos',
    'movimientosPaginados',
    'transacciones',
    'inversiones',
    'recurrentes',
    'presupuestos',
    'ingresos',
    'dashboard',
  ])
    qc.invalidateQueries({ queryKey: [clave] })
}

export function useActualizarCategoria() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & CrearCategoria) =>
      financeApi.actualizarCategoria(id, body),
    onSuccess: () => invalidarCategorias(qc),
  })
}

export function useEliminarCategoria() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, destinoId }: { id: number; destinoId?: number }) =>
      financeApi.eliminarCategoria(id, destinoId),
    onSuccess: () => invalidarCategorias(qc),
  })
}

/** Cuánto se usa cada categoría. Cambia con cada movimiento, así que se pide al entrar. */
export function useUsosCategorias() {
  return useQuery({
    queryKey: ['categorias', 'usos'],
    queryFn: financeApi.usosCategorias,
    staleTime: 0,
  })
}

export function useGruposCategorias() {
  return useQuery({ queryKey: ['categorias', 'grupos'], queryFn: financeApi.gruposCategorias })
}

export function useGuardarGrupoCategorias() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Omit<GrupoCategoria, 'id'> & { id?: number }) =>
      id ? financeApi.actualizarGrupoCategorias({ id, ...body }) : financeApi.crearGrupoCategorias(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categorias'] }),
  })
}

export function useEliminarGrupoCategorias() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.eliminarGrupoCategorias(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categorias'] }),
  })
}

/** Guarda el orden. La lista cambia al momento y, si falla, vuelve a como estaba en el servidor. */
export function useOrdenarCategorias() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ['ordenarCategorias'],
    // Con las flechas se guarda en cada pulsación: de una en una y en orden.
    scope: { id: 'ordenarCategorias' },
    mutationFn: (orden: OrdenCategorias) => financeApi.ordenarCategorias(orden),
    onMutate: async (orden) => {
      const colocar = () => {
        const grupos = qc.getQueryData<GrupoCategoria[]>(['categorias', 'grupos']) ?? []
        const deId = new Map(grupos.map((g) => [g.id, g]))
        qc.setQueryData<GrupoCategoria[]>(['categorias', 'grupos'], [
          ...grupos.filter((g) => g.tipo !== orden.tipo),
          ...orden.grupos.flatMap((g) => (g.grupoId === null ? [] : (deId.get(g.grupoId) ?? []))),
        ])
        qc.setQueryData<CategoriaResponse[]>(['categorias'], (antes = []) => {
          const porId = new Map(antes.map((c) => [c.id, c]))
          return [
            ...antes.filter((c) => c.tipo !== orden.tipo),
            ...orden.grupos.flatMap((g) =>
              g.categorias.flatMap((id) => {
                const c = porId.get(id)
                const grupoNombre = g.grupoId === null ? null : (deId.get(g.grupoId)?.nombre ?? null)
                return c ? [{ ...c, grupoId: g.grupoId, grupoNombre }] : []
              }),
            ),
          ]
        })
      }
      // Ya mismo, para que dos flechas seguidas partan de lo último; y otra vez por si
      // al cancelar una petición en marcha ha vuelto lo anterior.
      colocar()
      await qc.cancelQueries({ queryKey: ['categorias'] })
      colocar()
    },
    onSettled: () => {
      // Con otro cambio en cola, lo que hay en el servidor aún no es lo último.
      if (qc.isMutating({ mutationKey: ['ordenarCategorias'] }) === 1)
        qc.invalidateQueries({ queryKey: ['categorias'] })
    },
  })
}

export function useCrearDeuda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: DeudaDTO) => financeApi.crearDeuda(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deudas'] })
      qc.invalidateQueries({ queryKey: ['deudaResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useActualizarDeuda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & DeudaDTO) =>
      financeApi.actualizarDeuda(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deudas'] })
      qc.invalidateQueries({ queryKey: ['deudaResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

/** Paga una deuda desde una cuenta: cambian la deuda, la cuenta y sus movimientos. */
export function usePagarDeuda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & PagoDeudaDTO) =>
      financeApi.pagarDeuda(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deudas'] })
      qc.invalidateQueries({ queryKey: ['deudaResumen'] })
      invalidarMovimientos(qc)
    },
  })
}

export function useEliminarDeuda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.eliminarDeuda(id),
    // Borrado optimista: quitamos la deuda de la lista al instante y la
    // restauramos si la API falla.
    onMutate: async (id: number) => {
      await qc.cancelQueries({ queryKey: ['deudas'] })
      const prev = qc.getQueryData<DeudaResponse[]>(['deudas'])
      qc.setQueryData<DeudaResponse[]>(['deudas'], (old) =>
        (old ?? []).filter((d) => d.id !== id),
      )
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(['deudas'], ctx.prev)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['deudas'] })
      qc.invalidateQueries({ queryKey: ['deudaResumen'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useCrearRecurrente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CrearGasto) => financeApi.crearRecurrente(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurrentes'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useActualizarRecurrente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & ActualizarGasto) =>
      financeApi.actualizarRecurrente(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurrentes'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useNuevoPrecioRecurrente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & NuevoPrecioRequest) =>
      financeApi.nuevoPrecioRecurrente(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurrentes'] })
      invalidarPatrimonio(qc)
    },
  })
}

export function useEliminarRecurrente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.removeRecurrente(id),
    // Borrado optimista: quitamos el recurrente de la lista al instante y lo
    // restauramos si la API falla.
    onMutate: async (id: number) => {
      await qc.cancelQueries({ queryKey: ['recurrentes'] })
      const prev = qc.getQueryData<GastoRecurrenteResponse[]>(['recurrentes'])
      qc.setQueryData<GastoRecurrenteResponse[]>(['recurrentes'], (old) =>
        (old ?? []).filter((r) => r.id !== id),
      )
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(['recurrentes'], ctx.prev)
    },
    // Sus movimientos siguen, pero ya no son el pago de nada.
    onSettled: () => invalidarMovimientos(qc),
  })
}

// ── Pagos de recurrentes: el movimiento que paga cada mes ('2026-11') ──

export function useSugerenciasPagos(mes: string) {
  return useQuery({
    queryKey: ['recurrentes', 'sugerencias', mes],
    queryFn: () => financeApi.sugerenciasPagos(mes),
  })
}

export function useCandidatosPago(id: number, mes: string, activo: boolean) {
  return useQuery({
    queryKey: ['recurrentes', 'candidatos', id, mes],
    queryFn: () => financeApi.candidatosPagoRecurrente(id, mes),
    enabled: activo,
  })
}

export function useApuntarPago() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & ApuntarPagoDTO) => financeApi.apuntarPagoRecurrente(id, body),
    onSettled: () => invalidarMovimientos(qc),
  })
}

export function useEnlazarPago() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, mes, transaccionId }: { id: number; mes: string; transaccionId: number }) =>
      financeApi.enlazarPagoRecurrente(id, mes, transaccionId),
    onSettled: () => invalidarMovimientos(qc),
  })
}

export function useDesenlazarPago() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, mes, transaccionId }: { id: number; mes: string; transaccionId?: number }) =>
      financeApi.desenlazarPagoRecurrente(id, mes, transaccionId),
    onSettled: () => invalidarMovimientos(qc),
  })
}

// ── Sección Cuentas ──
export function usePatrimonio() {
  return useQuery({ queryKey: ['patrimonio'], queryFn: financeApi.patrimonio })
}

export function usePatrimonioEvolucion(rango: RangoPatrimonio, paso: PasoPatrimonio = 'AUTO', solo: string[] = []) {
  return useQuery({
    queryKey: ['patrimonio', 'evolucion', rango, paso, solo],
    queryFn: () => financeApi.patrimonioEvolucion(rango, paso, solo),
    placeholderData: keepPreviousData,
  })
}

export function useCambiosDeuda(id: number | null) {
  return useQuery({
    queryKey: ['patrimonio', 'deuda', id],
    queryFn: () => financeApi.cambiosDeuda(id as number),
    enabled: id != null,
  })
}

export function useValoresPorMes(clave: string) {
  return useQuery({
    queryKey: ['patrimonio', 'valores', clave],
    queryFn: () => financeApi.valoresPorMes(clave),
  })
}

/** Lo que cambia al tocar una cuenta o una deuda desde Cuentas: puede afectar a casi todo. */
function invalidarCuentas(qc: QC) {
  invalidarMovimientos(qc)
  qc.invalidateQueries({ queryKey: ['inversiones'] })
  qc.invalidateQueries({ queryKey: ['deudas'] })
  qc.invalidateQueries({ queryKey: ['deudaResumen'] })
}

export function useCambiarElemento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clave, ...body }: { clave: string } & CambiosElemento) =>
      financeApi.cambiarElemento(clave, body),
    onSuccess: () => invalidarCuentas(qc),
  })
}

export function useCerrarCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, destinoId }: { id: number; destinoId: number | null }) =>
      financeApi.cerrarCuenta(id, destinoId),
    onSuccess: () => invalidarCuentas(qc),
  })
}

export function useReabrirCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.reabrirCuenta(id),
    onSuccess: () => invalidarCuentas(qc),
  })
}

export function useCorregirValores() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clave, meses }: { clave: string; meses: ValorMes[] }) =>
      financeApi.corregirValores(clave, meses),
    onSuccess: () => invalidarPatrimonio(qc),
  })
}

/** Alta (sin `id`) o cambio de nombre de un grupo propio. */
export function useGuardarGrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, nombre, deDeudas }: { id?: number; nombre: string; deDeudas: boolean }) =>
      id ? financeApi.renombrarGrupo(id, nombre, deDeudas) : financeApi.crearGrupo(nombre, deDeudas),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['patrimonio'] }),
  })
}

export function useBorrarGrupo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => financeApi.borrarGrupo(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['patrimonio'] }),
  })
}

// ── Huchas ──
export function useHuchas() {
  return useQuery({ queryKey: ['huchas'], queryFn: huchasApi.resumen })
}

export function useActividadHucha(id: number, enabled: boolean) {
  return useQuery({ queryKey: ['huchas', id, 'actividad'], queryFn: () => huchasApi.actividad(id), enabled })
}

export function useMovimientosDeHuchas(cuentaId: number, enabled: boolean) {
  return useQuery({ queryKey: ['huchas', 'cuenta', cuentaId], queryFn: () => huchasApi.deCuenta(cuentaId), enabled })
}

/** Repartir el saldo no lo cambia: basta con recargar las huchas. */
function useCambioDeHuchas<V, R>(mutationFn: (v: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['huchas'] })
      qc.invalidateQueries({ queryKey: ['trofeos'] })
      qc.invalidateQueries({ queryKey: ['rango'] })
    },
  })
}

/** Crear o borrar una sí toca lo demás: puede subir el saldo inicial y soltar los gastos que pagaba. */
function useCambioConSaldo<V, R>(mutationFn: (v: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => invalidarMovimientos(qc) })
}

export const useCrearHuchas = () => useCambioConSaldo(huchasApi.crear)
export const useBorrarHucha = () => useCambioConSaldo(huchasApi.borrar)
export const useEditarHucha = () =>
  useCambioConSaldo(({ id, ...body }: { id: number } & EditarHuchaDTO) => huchasApi.editar(id, body))
export const useOrdenarHuchas = () => useCambioDeHuchas(huchasApi.ordenar)
export const useArchivarHucha = () => useCambioDeHuchas(huchasApi.archivar)
export const useRecuperarHucha = () => useCambioDeHuchas(huchasApi.recuperar)
export const useAsignarDinero = () => useCambioDeHuchas(huchasApi.asignar)
export const useBorrarMovimientoHucha = () => useCambioDeHuchas(huchasApi.borrarMovimiento)
export const useUsarCuentaParaHuchas = () =>
  useCambioDeHuchas(({ id, usar }: { id: number; usar: boolean }) => huchasApi.usarCuenta(id, usar))

// ── Me deben ──
export function usePrestamos() {
  return useQuery({ queryKey: ['prestamos'], queryFn: prestamosApi.todos })
}

/** Prestar y cobrar mueven dinero y cambian qué cuenta como gasto o ingreso. */
function useCambioDePrestamos<V, R>(mutationFn: (v: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => invalidarMovimientos(qc) })
}
export const useCrearPrestamo = () => useCambioDePrestamos(prestamosApi.crear)
export const useActualizarPrestamo = () =>
  useCambioDePrestamos(({ id, ...body }: { id: number } & PrestamoDTO) => prestamosApi.editar(id, body))
export const useEliminarPrestamo = () => useCambioDePrestamos(prestamosApi.borrar)
export const useCobrarPrestamo = () =>
  useCambioDePrestamos(({ id, ...body }: { id: number } & CobroDTO) => prestamosApi.cobrar(id, body))
export const useSoltarCobro = () =>
  useCambioDePrestamos((v: { id: number; transaccionId: number }) => prestamosApi.soltarCobro(v.id, v.transaccionId))
export const usePerderPrestamo = () =>
  useCambioDePrestamos((v: { id: number; perdido: boolean }) => prestamosApi.perder(v.id, v.perdido))
export const useRepartirGasto = () =>
  useCambioDePrestamos((v: { id: number; personas: PersonaDebe[] }) => prestamosApi.repartir(v.id, v.personas))
