import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { hoyISO } from '@/lib/fecha'
import { renderApp } from '@/test/render'
import type { InversionResponse } from '@/types/api'
import Inversiones from './Inversiones'

vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }))
vi.mock('react-chartjs-2', () => ({ Line: () => null, Bar: () => null, Doughnut: () => null, Chart: () => null }))
vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => (o[k] ??= vi.fn()),
    has: () => true,
  }),
}))
const api = vi.mocked(financeApi)

const base = { categoriaId: 5, categoriaNombre: 'Fondos', categoriaColor: null, codigo: null, precioFecha: null, precioAutomatico: false, precioMedio: null, porcentajePlusvalia: 20, noCotiza: false, divisa: null, zonas: {}, sectores: {} }
const mundo = { ...base, id: 7, nombre: 'Mundo', cuentaId: 3, cuentaNombre: 'Broker', capitalAportado: 100, capitalTotal: 150, plusvalia: 50, cantidad: 10, precio: 15 } as InversionResponse
const oro = { ...base, id: 8, nombre: 'Oro', cuentaId: 4, cuentaNombre: 'Caja', capitalAportado: 100, capitalTotal: 120, plusvalia: 20, cantidad: null, precio: null } as InversionResponse
const cuenta = { plataforma: null, cuentaVinculadaId: null, color: null, capitalAportado: 100, plusvalia: 50, porcentajePlusvalia: 50, rendimientos12m: 0 }

beforeEach(() => {
  api.inversiones.mockResolvedValue([mundo, oro])
  api.cuentasInversion.mockResolvedValue([
    { ...cuenta, id: 3, nombre: 'Broker', efectivo: 500, valorPosiciones: 150, valorTotal: 650 },
    { ...cuenta, id: 4, nombre: 'Caja', efectivo: 0, valorPosiciones: 120, valorTotal: 120 },
  ] as never)
  api.cuentas.mockResolvedValue([])
  api.categorias.mockResolvedValue([{ id: 5, nombre: 'Fondos', tipo: 'INVERSION' }] as never)
  api.variacionesInversion.mockResolvedValue({ inicio: '2026-01-01', total: null, posiciones: [] } as never)
  api.patrimonioEvolucion.mockResolvedValue({ fechas: [], total: [], faltan: [] } as never)
  api.preciosInversion.mockResolvedValue({ fechas: [], precios: [] } as never)
  api.transacciones.mockResolvedValue([])
  api.operarInversion.mockReset().mockResolvedValue(mundo as never)
  api.crearInversion.mockReset().mockResolvedValue(mundo as never)
  api.actualizarInversion.mockReset().mockResolvedValue(oro as never)
})

const panel = () => screen.getByRole('dialog')
const abrir = async (nombre: RegExp) => userEvent.click(await screen.findByRole('button', { name: nombre }))

it('sin dos precios la variación es «—» y no un 0 %', async () => {
  renderApp(<Inversiones />)
  const fila = await screen.findByRole('button', { name: /^Mundo/ })
  expect(fila).toHaveTextContent('—')
  expect(fila).not.toHaveTextContent('0,00 %')
})

it('comprar suma la comisión, comprueba el efectivo y manda la operación', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  await user.type(screen.getByLabelText('Cantidad'), '33.3')
  await user.type(screen.getByLabelText('Comisión (opcional)'), '1')
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('500,50')
  expect(api.operarInversion).not.toHaveBeenCalled()

  await user.clear(screen.getByLabelText('Cantidad'))
  await user.type(screen.getByLabelText('Cantidad'), '2')
  expect(panel()).toHaveTextContent('Pagas 31,00')
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  await waitFor(() => expect(api.operarInversion).toHaveBeenCalled())
  expect(JSON.stringify(api.operarInversion.mock.calls[0])).toContain(
    `"tipo":"COMPRA","cantidad":2,"precio":15,"desdeEfectivo":true,"comision":1,"fecha":"${hoyISO()}"`)
  // Guardado: vuelve a la posición sin preguntar por cambios sin guardar.
  expect(await screen.findByText('Detalle de la posición')).toBeInTheDocument()
})

it('la compra lleva la fecha elegida, nunca futura', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  await user.type(screen.getByLabelText('Cantidad'), '2')
  const fecha = screen.getByLabelText('Fecha')
  expect(fecha).toHaveValue(hoyISO())
  fireEvent.change(fecha, { target: { value: '2999-01-01' } })
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Indica una fecha que no sea futura.')
  expect(api.operarInversion).not.toHaveBeenCalled()

  fireEvent.change(fecha, { target: { value: '2026-03-05' } })
  await user.click(within(panel()).getByRole('button', { name: 'Comprar' }))
  await waitFor(() => expect(api.operarInversion).toHaveBeenCalled())
  expect(JSON.stringify(api.operarInversion.mock.calls[0])).toContain('"fecha":"2026-03-05"')
})

it('al dar de alta, la aportación que sale del efectivo tampoco puede ser futura', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/Añadir$/)
  await user.click(within(panel()).getByRole('button', { name: /posición/i }))
  await user.type(screen.getByLabelText('Capital aportado'), '50')
  await user.type(screen.getByLabelText('Precio de una unidad'), '25')
  await user.type(screen.getByLabelText('Cantidad'), '2')
  await user.click(screen.getByText('Selecciona categoría'))
  await user.click(await screen.findByRole('option', { name: /Fondos/ }))
  expect(screen.getByRole('checkbox', { name: /Descontar del efectivo de Broker/ })).toBeChecked()
  const fecha = screen.getByLabelText('Fecha de la aportación')
  expect(fecha).toHaveValue(hoyISO())
  fireEvent.change(fecha, { target: { value: '2999-01-01' } })
  await user.click(within(panel()).getByRole('button', { name: 'Añadir' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Indica una fecha que no sea futura.')
  expect(api.crearInversion).not.toHaveBeenCalled()

  fireEvent.change(fecha, { target: { value: '2026-03-05' } })
  await user.click(within(panel()).getByRole('button', { name: 'Añadir' }))
  await waitFor(() => expect(api.crearInversion).toHaveBeenCalled())
  expect(JSON.stringify(api.crearInversion.mock.calls[0])).toContain('"fecha":"2026-03-05"')
})

it('no deja vender más de lo que hay', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Vender' }))
  await user.type(screen.getByLabelText('Cantidad'), '11')
  await user.click(within(panel()).getByRole('button', { name: 'Vender' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Solo tienes 10')
  expect(api.operarInversion).not.toHaveBeenCalled()
})

it('completar la cantidad propone cuántas son y solo manda lo que cambia', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/Completar/)
  await user.click(within(panel()).getByRole('button', { name: /Oro/ }))
  await user.type(screen.getByLabelText('Precio de una unidad'), '60')
  expect(panel()).toHaveTextContent('son unas 2.')
  await user.type(screen.getByLabelText('Cantidad'), '2.5')
  expect(panel()).toHaveTextContent('Valdrá 150,00')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(api.actualizarInversion).toHaveBeenCalled())
  expect(JSON.stringify(api.actualizarInversion.mock.calls[0])).toMatch(/\{"cantidad":2.5,"precio":60\}/)
})

it('avisa antes de perder lo escrito', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Editar' }))
  await user.type(screen.getByLabelText('Nombre'), 'x')
  await user.click(within(panel()).getByRole('button', { name: 'Cancelar' }))
  await user.click(await screen.findByRole('button', { name: 'Seguir editando' }))
  expect(screen.getByLabelText('Nombre')).toHaveValue('Mundox')
})

it('el filtro de cuentas cambia el resumen y la tabla', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Filtrar|^Cuentas/)
  await user.click(screen.getByLabelText('Broker'))
  await user.click(screen.getByRole('button', { name: 'Aplicar' }))
  expect(screen.queryByRole('button', { name: /^Mundo/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Oro/ })).toBeInTheDocument()
  expect(screen.getByText('1 cuenta · 1 posición')).toBeInTheDocument()
})

it('el gráfico se elige en un desplegable, con los filtros de cada uno', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  const graficos = within(await screen.findByRole('region', { name: 'Gráficos' }))
  const elegir = async (de: string, a: RegExp) => {
    await user.click(graficos.getByRole('button', { name: `Gráfico: ${de}` }))
    await user.click(graficos.getByRole('button', { name: a }))
  }
  expect(graficos.getByRole('button', { name: 'Periodo: 3 meses' })).toBeInTheDocument()
  await elegir('Evolución', /^Reparto/)
  expect(graficos.queryByRole('button', { name: /^Periodo/ })).not.toBeInTheDocument()
  expect(graficos.getByText('Valor total')).toBeInTheDocument()
  await elegir('Reparto', /^Plusvalía/)
  await user.click(graficos.getByRole('button', { name: 'Unidad: En euros' }))
  await user.click(graficos.getByRole('button', { name: /^En porcentaje/ }))
  // De 200 aportados a 270.
  expect(graficos.getByText('+35,0 %').closest('b')).toHaveTextContent(/^\+35,0 %\+70,00/)
})

const elegir = async (user: ReturnType<typeof userEvent.setup>, menu: RegExp, opcion: RegExp) => {
  await user.click(await screen.findByRole('button', { name: menu }))
  await user.click(screen.getByRole('button', { name: opcion }))
}

it('guarda divisa, zona y sector, y solo admite lo que se pasa por redondeo', async () => {
  api.clasificarInversion.mockResolvedValue({ ...mundo, divisa: 'USD', zonas: { EUROPA: 100 } })
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Cambiar divisa, zona y sector' }))
  await user.type(screen.getByLabelText('Norteamérica'), '70')
  await user.type(screen.getByLabelText('Europa'), '40')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('que sumen 100')
  expect(api.clasificarInversion).not.toHaveBeenCalled()

  await user.clear(screen.getByLabelText('Europa'))
  await user.type(screen.getByLabelText('Europa'), '30.3')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(api.clasificarInversion).toHaveBeenCalledWith(7, {
    divisa: null, zonas: { NORTEAMERICA: 70, EUROPA: 30.3 }, sectores: {},
  }))
  expect(await screen.findByText('Detalle de la posición')).toBeInTheDocument()
})

it('el reparto se abre por partes y se puede quitar una categoría, pero no todas', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await elegir(user, /^Gráfico/, /^Reparto/)
  await elegir(user, /^Agrupar el reparto/, /^Por zona/)
  await user.click(screen.getByRole('button', { name: /^Sin indicar/ }))
  expect(screen.getByRole('button', { name: '‹ Volver' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '‹ Volver' }))
  await user.click(screen.getByRole('button', { name: /^Filtrar el reparto/ }))
  await user.click(screen.getByRole('checkbox', { name: 'Fondos' }))
  expect(screen.getByRole('checkbox', { name: 'Efectivo' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: /^Sin indicar/ })).not.toBeInTheDocument()
})

const rendimiento = (desde: string) => ({
  desde,
  total: {
    ganado: 65, valor: 50, cobrado: 10, vendido: 8, comisiones: -2, impuestos: -1,
    rentabilidad: 5, rentabilidadAnual: null, rentabilidadDinero: 4, rentabilidadDineroAnual: null,
  },
  anios: [{ anio: 2026, mes: null, rentabilidad: 5, ganado: 65, gastos: -3 }],
  meses: [{ anio: 2026, mes: 3, rentabilidad: 5, ganado: 65, gastos: -3 }],
})

it('el rendimiento enseña de dónde sale y, en el mapa, los euros del mes', async () => {
  api.rendimientoInversion.mockResolvedValue(rendimiento('2026-03-01'))
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await elegir(user, /^Gráfico/, /^Rendimiento/)
  expect(await screen.findByText('Total ganado')).toBeInTheDocument()
  // Con menos de un año no se inventa una cifra anual.
  expect(screen.queryByText('La misma, al año')).not.toBeInTheDocument()
  await elegir(user, /^Tipo de gráfico/, /^Mapa de calor/)
  await user.click(screen.getByRole('button', { name: /^marzo de 2026/i }))
  expect(screen.getByText(/^Marzo de 2026/)).toHaveTextContent('+65,00')
})

it('el primer día no enseña ceros', async () => {
  api.rendimientoInversion.mockResolvedValue(rendimiento(hoyISO()))
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await elegir(user, /^Gráfico/, /^Rendimiento/)
  expect(await screen.findByText('Empieza a contar hoy')).toBeInTheDocument()
  expect(screen.queryByText('Total ganado')).not.toBeInTheDocument()
  // Lo que ya se sabe sí sale; lo que no, «—».
  expect(screen.getByText('Ganancia de lo que tienes').nextSibling).toHaveTextContent(/^\+70,00/)
  expect(screen.getByText('Ganancia de lo vendido').nextSibling).toHaveTextContent(/^—/)
})

it('dice a qué posiciones no les llega el precio, y nada si no está activado', async () => {
  api.preciosAutomaticos.mockResolvedValue({
    activo: true, actualizadas: 1, disponible: true, sinPrecio: [{ inversionId: 7, motivo: 'OTRA_DIVISA' }],
  })
  const { unmount } = renderApp(<Inversiones />)
  expect(await screen.findByText(/Mundo \(solo está en otra divisa\)/)).toBeInTheDocument()
  // Ha cambiado un precio: se vuelven a pedir las posiciones.
  await waitFor(() => expect(api.inversiones.mock.calls.length).toBeGreaterThan(1))
  unmount()

  api.preciosAutomaticos.mockResolvedValue({ activo: false, actualizadas: 0, disponible: true, sinPrecio: [] })
  renderApp(<Inversiones />)
  expect(await screen.findByRole('button', { name: /^Mundo/ })).toBeInTheDocument()
  expect(screen.queryByText(/Sin precio nuevo/)).not.toBeInTheDocument()
})

it('el panel dice si el precio es automático o a mano', async () => {
  api.inversiones.mockResolvedValue([{ ...mundo, precioFecha: '2026-01-05', precioAutomatico: true }, { ...mundo, id: 9, nombre: 'Letras', precioFecha: '2026-01-01' }])
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  expect(within(panel()).getByText(/^Automático · cierre del 5 ene/)).toBeInTheDocument()
  await abrir(/^Letras/)
  expect(within(panel()).getByText(/^A mano · 1 ene/)).toBeInTheDocument()
})

it('con precio automático enseña el que encuentra y guarda sin mandarlo', async () => {
  api.preciosAutomaticos.mockResolvedValue({ activo: true, actualizadas: 0, disponible: true, sinPrecio: [] })
  api.precioEncontrado.mockImplementation(async (c: string) => (c === 'IE00EJEMPL12'
    ? { precio: 12, fecha: '2026-01-05', motivo: null } : { precio: null, fecha: null, motivo: 'NO_ENCONTRADO' }))
  api.actualizarInversion.mockResolvedValue({ ...oro, cantidad: 9, precio: 12, precioAutomatico: true })
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Oro/)
  await user.click(within(panel()).getByRole('button', { name: 'Añadir cantidad' }))
  await user.click(await screen.findByRole('button', { name: /^Cómo se valora/ }))
  await user.click(screen.getByRole('option', { name: 'Precio automático' }))
  expect(screen.queryByLabelText('Precio de una unidad')).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('ISIN'), 'IE00EJEMPL99')
  expect(await screen.findByText(/No hay precio para ese código/)).toBeInTheDocument()
  await user.clear(screen.getByLabelText('ISIN'))
  await user.type(screen.getByLabelText('ISIN'), 'ie00ejempl12')
  expect(await screen.findByText(/Precio encontrado/)).toHaveTextContent(/12,00.*Cierre del 5 ene/)
  expect(screen.getByText(/son unas 10\. Pon la que diga tu bróker/)).toBeInTheDocument()
  // Solo se pregunta por códigos completos.
  expect(api.precioEncontrado.mock.calls.map(([c]) => c)).toEqual(['IE00EJEMPL99', 'IE00EJEMPL12'])
  await user.type(screen.getByLabelText('Cantidad'), '9')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(api.actualizarInversion).toHaveBeenCalledWith(8, { codigo: 'IE00EJEMPL12', cantidad: 9, precioAutomatico: true }))
})

it('sin precios automáticos no se ofrecen', async () => {
  api.preciosAutomaticos.mockResolvedValue({ activo: false, actualizadas: 0, disponible: true, sinPrecio: [] })
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Editar' }))
  await user.click(screen.getByRole('button', { name: /^Cómo se valora/ }))
  expect(screen.getByRole('option', { name: 'Precio a mano' })).toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'Precio automático' })).not.toBeInTheDocument()
})

it('el valor actual se cambia a mano sin tener la cantidad', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Oro/)
  await user.click(within(panel()).getByRole('button', { name: 'Cambiar valor actual' }))
  await user.clear(screen.getByLabelText('Valor actual'))
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Escribe lo que vale ahora.')
  await user.type(screen.getByLabelText('Valor actual'), '131.5')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(api.actualizarInversion).toHaveBeenCalledWith(8, { valorActual: 131.5 }))
  expect(await screen.findByText('Detalle de la posición')).toBeInTheDocument()
})

it('con cantidad, el valor escrito se guarda como precio de una unidad', async () => {
  const user = userEvent.setup()
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  await user.click(within(panel()).getByRole('button', { name: 'Cambiar valor actual' }))
  await user.clear(screen.getByLabelText('Valor actual'))
  await user.type(screen.getByLabelText('Valor actual'), '162.5')
  expect(panel()).toHaveTextContent('cada unidad sale a 16,25')
  await user.click(within(panel()).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(api.actualizarInversion).toHaveBeenCalledWith(7, { precio: 16.25 }))
})

it('editar una posición sin cantidad enseña su valor, y con precio automático no se escribe', async () => {
  const user = userEvent.setup()
  api.inversiones.mockResolvedValue([{ ...mundo, precioAutomatico: true }, oro])
  renderApp(<Inversiones />)
  await abrir(/^Mundo/)
  expect(within(panel()).queryByRole('button', { name: 'Cambiar valor actual' })).not.toBeInTheDocument()
  await abrir(/^Oro/)
  await user.click(within(panel()).getByRole('button', { name: 'Editar' }))
  expect(screen.getByLabelText('Valor actual')).toHaveValue(120)
})
