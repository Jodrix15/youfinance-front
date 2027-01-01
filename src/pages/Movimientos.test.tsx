import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { financeApi } from '@/lib/finance'
import { hoyISO } from '@/lib/fecha'
import { esteMes, tituloPeriodo, vecino } from '@/lib/periodo'
import { renderApp } from '@/test/render'
import Movimientos from './Movimientos'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  huchasApi: { resumen: async () => ({ huchas: [], cuentas: [] }), deCuenta: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    cuentas: vi.fn(),
    categorias: vi.fn(),
    inversiones: vi.fn(),
    movimientosPaginados: vi.fn(),
    crearTransaccion: vi.fn(),
    actualizarTransaccion: vi.fn(),
    crearCategoria: vi.fn(),
    editarMovimientos: vi.fn(),
    borrarMovimientos: vi.fn(),
    recurrentes: vi.fn(),
    enlazarPagoRecurrente: vi.fn(),
    desenlazarPagoRecurrente: vi.fn(),
  },
}))
const api = vi.mocked(financeApi)

const base = {
  cuentaId: 1,
  cuentaNombre: 'Diario',
  fechaTransaccion: '2026-05-03',
  transferenciaId: null,
  cuentaContrapartidaId: null,
  cuentaContrapartidaNombre: null,
}
const compra = { ...base, id: 7, tipoMovimiento: 'GASTO', importe: -12.5, descripcion: 'Mercado', categoriaId: 3, categoriaNombre: 'Comida' }
const cafe = { ...compra, id: 8, descripcion: 'Café', importe: -2 }
const nomina = { ...base, id: 9, tipoMovimiento: 'INGRESO', importe: 1000, descripcion: 'Paga', categoriaId: 4, categoriaNombre: 'Nómina' }
const traspaso = {
  ...base, id: 10, tipoMovimiento: 'TRANSFERENCIA', importe: -50, descripcion: 'Hucha', categoriaId: null, categoriaNombre: null,
  fechaTransaccion: '2026-05-02', transferenciaId: 'x', cuentaContrapartidaId: 2, cuentaContrapartidaNombre: 'Ahorro',
}
const aportacion = { ...base, id: 11, cuentaId: 5, cuentaNombre: 'Broker', tipoMovimiento: 'INVERSION', importe: -30, descripcion: 'Aportación', categoriaId: 6, categoriaNombre: 'Fondos' }

function lista(contenido: unknown[], resto = {}) {
  api.movimientosPaginados.mockResolvedValue({
    contenido, totalPaginas: 1, totalElementos: contenido.length, ingresos: 0, gastos: 12.5, diferencia: -12.5, ...resto,
  } as never)
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset())
  api.cuentas.mockResolvedValue([
    { id: 5, nombreCuenta: 'Broker', tipo: 'INVERSION', saldo: 40 },
    { id: 1, nombreCuenta: 'Diario', tipo: 'CORRIENTE', saldo: 100 },
    { id: 2, nombreCuenta: 'Ahorro', tipo: 'CORRIENTE', saldo: 500 },
  ] as never)
  api.categorias.mockResolvedValue([
    { id: 3, nombre: 'Comida', tipo: 'GASTO', origenIngreso: null, color: null },
    { id: 12, nombre: 'Educación', tipo: 'GASTO', origenIngreso: null, color: null },
    { id: 4, nombre: 'Nómina', tipo: 'INGRESO', origenIngreso: 'ACTIVO', color: null },
    { id: 6, nombre: 'Fondos', tipo: 'INVERSION', origenIngreso: null, color: null },
  ] as never)
  api.inversiones.mockResolvedValue([])
  api.crearTransaccion.mockResolvedValue({} as never)
  api.actualizarTransaccion.mockResolvedValue({} as never)
  api.crearCategoria.mockResolvedValue({ id: 20 } as never)
  api.editarMovimientos.mockResolvedValue(undefined)
  api.borrarMovimientos.mockResolvedValue(undefined)
  api.recurrentes.mockResolvedValue([])
  api.enlazarPagoRecurrente.mockResolvedValue({} as never)
  api.desenlazarPagoRecurrente.mockResolvedValue(undefined)
  lista([compra, cafe, nomina, traspaso, aportacion])
})

async function abrir(ruta = '/movimientos') {
  const user = userEvent.setup()
  renderApp(<Movimientos />, ruta)
  await screen.findByRole('table')
  return user
}
const boton = (name: string | RegExp) => screen.getByRole('button', { name })
const fila = (texto: string) => screen.getByText(texto).closest('tr')!
const ultimaBusqueda = () => api.movimientosPaginados.mock.calls.at(-1)![0]

const quitar = (que: string) => boton(`Quitar el filtro ${que}`)

describe('filtros', () => {
  it('solo enseña movimientos: ni saldos ni posiciones', async () => {
    await abrir('/movimientos?cuenta=5')
    expect(screen.queryByText(/640,00|40,00/)).not.toBeInTheDocument()
    expect(screen.queryByText('Posiciones')).not.toBeInTheDocument()
    expect(api.inversiones).not.toHaveBeenCalled()
  })

  it('un enlace puede traer ya el tipo y las fechas', async () => {
    await abrir('/movimientos?tipo=GASTO&desde=2026-02-01&hasta=2026-02-28')
    expect(ultimaBusqueda()).toMatchObject({ tipo: ['GASTO'], desde: '2026-02-01', hasta: '2026-02-28' })
  })

  it('se eligen varias cuentas, categorías e importe y se aplican de una vez', async () => {
    const user = await abrir()
    const antes = api.movimientosPaginados.mock.calls.length
    await user.click(boton('Filtros'))
    await user.type(screen.getByLabelText('Buscar categoría'), 'educacion{Enter}')
    await user.click(screen.getByRole('checkbox', { name: 'Comida' }))
    await user.click(screen.getByRole('tab', { name: 'Cuentas' }))
    await user.click(screen.getByRole('checkbox', { name: 'Todas: Corrientes' }))
    await user.click(screen.getByRole('tab', { name: 'Importe' }))
    // Al revés: se entiende igual.
    await user.type(screen.getByLabelText('Desde'), '50')
    await user.type(screen.getByLabelText('Hasta'), '10')
    expect(api.movimientosPaginados).toHaveBeenCalledTimes(antes)
    await user.click(boton('Aplicar'))
    await waitFor(() =>
      expect(ultimaBusqueda()).toMatchObject({ categoriaId: [12, 3], cuentaId: [1, 2], importeMin: 10, importeMax: 50 }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(boton('Filtros: 5')).toBeInTheDocument()

    await user.click(quitar('Diario'))
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ cuentaId: [2], categoriaId: [12, 3] }))
    await user.click(boton('Quitar todos'))
    await waitFor(() =>
      expect(ultimaBusqueda()).toMatchObject({ cuentaId: [], categoriaId: [], importeMin: undefined, importeMax: undefined }),
    )
    expect(screen.queryByRole('group', { name: 'Filtros activos' })).not.toBeInTheDocument()
  })

  it('cancelar o Escape no cambian nada', async () => {
    const user = await abrir()
    const antes = api.movimientosPaginados.mock.calls.length
    for (const salir of [() => user.click(boton('Cancelar')), () => user.keyboard('{Escape}')]) {
      await user.click(boton('Filtros'))
      await user.click(screen.getByRole('checkbox', { name: 'Comida' }))
      await salir()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    }
    expect(boton('Filtros')).toHaveFocus()
    expect(api.movimientosPaginados).toHaveBeenCalledTimes(antes)
  })

  it('una categoría de gasto no pega con «Ingresos»: se quita sola', async () => {
    const user = await abrir('/movimientos?categoria=3')
    await user.click(boton('Filtros: 1'))
    await user.click(screen.getByRole('tab', { name: 'Tipo' }))
    await user.click(screen.getByRole('checkbox', { name: 'Ingresos' }))
    await user.click(screen.getByRole('tab', { name: 'Categorías' }))
    expect(screen.queryByRole('checkbox', { name: 'Comida' })).not.toBeInTheDocument()
    await user.click(boton('Aplicar'))
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ tipo: ['INGRESO'], categoriaId: [] }))
  })

  it('más de tres de lo mismo se juntan en una ficha', async () => {
    const user = await abrir('/movimientos?categoria=3,4,6,12')
    await user.click(quitar('4 categorías'))
    await waitFor(() => expect(ultimaBusqueda().categoriaId).toEqual([]))
  })

  it('empieza en este mes, y las flechas pasan de mes', async () => {
    const user = await abrir()
    expect(ultimaBusqueda()).toMatchObject(esteMes())
    await user.click(screen.getByRole('button', { name: `Ir a ${tituloPeriodo(vecino(esteMes(), -1)!)}` }))
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject(vecino(esteMes(), -1)!))
    await user.click(boton(/^Fechas: /))
    await user.click(boton('Cualquier fecha'))
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ desde: undefined, hasta: undefined }))
    await user.click(boton(/^Fechas: /))
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-05-10' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-05-01' } })
    await user.click(boton('Ver estas fechas'))
    await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ desde: '2026-05-01', hasta: '2026-05-10' }))
    expect(boton('Fechas: 1 may – 10 may 2026')).toBeInTheDocument()
  })

  it('va por páginas y al pasar de página se empieza por arriba', async () => {
    lista([compra, cafe], { totalPaginas: 2, totalElementos: 60 })
    const user = await abrir()
    expect(ultimaBusqueda()).toMatchObject({ page: 0, size: 50 })
    expect(screen.getByText('1–50 de 60')).toBeInTheDocument()
    expect(boton('Anterior')).toBeDisabled()
    const zona = screen.getByRole('table').closest('.pantalla-scroll')!
    zona.scrollTop = 300
    await user.click(boton('Siguiente'))
    expect(await screen.findByText('51–60 de 60')).toBeInTheDocument()
    expect(ultimaBusqueda().page).toBe(1)
    expect(zona.scrollTop).toBe(0)
    expect(boton('Siguiente')).toBeDisabled()
  })

  it('si la cuenta del enlace no existe salen todas', async () => {
    await abrir('/movimientos?cuenta=99')
    await waitFor(() => expect(ultimaBusqueda().cuentaId).toEqual([]))
    expect(boton('Filtros')).toBeInTheDocument()
  })

  it.each([['cuenta=1', 'Diario', { cuentaId: [1] }], ['categoria=3', 'Comida', { categoriaId: [3] }]])(
    'enlazada con %s enseña lo suyo de cualquier fecha, y se puede quitar',
    async (enlace, nombre, filtro) => {
      const user = await abrir(`/movimientos?${enlace}`)
      expect(ultimaBusqueda()).toMatchObject({ ...filtro, desde: undefined, hasta: undefined })
      await user.click(quitar(nombre))
      await waitFor(() => expect(ultimaBusqueda()).toMatchObject({ cuentaId: [], categoriaId: [] }))
    },
  )

  it('agrupa por día con el total que da el servidor, no el de la página', async () => {
    lista([compra, cafe, traspaso], {
      dias: [
        { fecha: '2026-05-03', movimientos: 3, total: -20 },
        { fecha: '2026-05-02', movimientos: 1, total: null },
      ],
    })
    await abrir()
    const dias = screen.getAllByRole('rowheader').map((h) => h.closest('tr')!.textContent)
    expect(dias[0]).toMatch(/^Domingo 3 de mayo.* · 3 movimientos−20,00\s€$/)
    expect(dias[1]).toMatch(/^Sábado 2 de mayo.* · 1 movimiento$/)
  })

  it('ordenada por importe no agrupa', async () => {
    const user = await abrir()
    await user.click(boton(/^Importe/))
    await waitFor(() => expect(ultimaBusqueda().sort).toBe('importe,desc'))
    expect(screen.queryByRole('rowheader')).not.toBeInTheDocument()
  })
})

describe('editar en la tabla', () => {
  it('cambia solo el campo tocado: Enter guarda y Escape deshace', async () => {
    const user = await abrir()
    await user.click(boton('Cambiar Descripción de Mercado'))
    await user.keyboard('Plaza{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([7], { descripcion: 'Plaza' }))

    await user.click(boton('Cambiar Importe de Café'))
    await user.keyboard('9{Escape}')
    expect(api.editarMovimientos).toHaveBeenCalledTimes(1)

    await user.click(boton('Cambiar Importe de Café'))
    await user.keyboard('3.5{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenLastCalledWith([8], { importe: 3.5 }))
    expect(api.editarMovimientos).toHaveBeenCalledTimes(2)
  })

  it('no guarda un importe de 0 ni si no cambia nada', async () => {
    const user = await abrir()
    await user.click(boton('Cambiar Importe de Café'))
    await user.keyboard('0{Enter}')
    expect(screen.getByLabelText('Importe de Café')).toBeInvalid()
    await user.keyboard('{Escape}')
    await user.click(boton('Cambiar Descripción de Café'))
    await user.keyboard('{Enter}')
    expect(api.editarMovimientos).not.toHaveBeenCalled()
  })

  it('cambia la categoría con unas letras, sin tildes, y Enter', async () => {
    const user = await abrir()
    await user.click(boton('Cambiar Categoría de Mercado'))
    expect(screen.queryByRole('option', { name: 'Nómina' })).not.toBeInTheDocument()
    await user.keyboard('educacion{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([7], { categoriaId: 12 }))
  })

  it('crea la categoría que no existe; en un ingreso pide la familia', async () => {
    const user = await abrir()
    await user.click(boton('Cambiar Categoría de Mercado'))
    await user.keyboard('Ocio{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([7], { categoriaId: 20 }))
    expect(api.crearCategoria).toHaveBeenCalledWith({ nombre: 'Ocio', tipo: 'GASTO', origenIngreso: undefined })

    await user.click(boton('Cambiar Categoría de Paga'))
    await user.keyboard('Piso')
    fireEvent.mouseDown(screen.getByRole('option', { name: /Piso.*Pasivo/ }))
    await waitFor(() =>
      expect(api.crearCategoria).toHaveBeenLastCalledWith({ nombre: 'Piso', tipo: 'INGRESO', origenIngreso: 'PASIVO' }),
    )
  })

  it('un gasto no puede pasar a una cuenta de inversión', async () => {
    const user = await abrir()
    await user.click(boton('Cambiar Cuenta de Mercado'))
    expect(screen.queryByRole('option', { name: 'Broker' })).not.toBeInTheDocument()
    await user.keyboard('aho{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([7], { cuentaId: 2 }))
  })

  it('en una transferencia se cambia cada cuenta y no hay categoría', async () => {
    const user = await abrir()
    expect(within(fila('Hucha')).queryByRole('button', { name: /Categoría/ })).not.toBeInTheDocument()
    await user.click(within(fila('Hucha')).getByRole('button', { name: 'Cambiar Cuenta de destino' }))
    expect(screen.queryByRole('option', { name: 'Diario' })).not.toBeInTheDocument()
    await user.keyboard('bro{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([10], { otraCuentaId: 5 }))
  })

  it('una aportación tiene el importe, la categoría y la cuenta con candado', async () => {
    await abrir()
    const f = within(fila('Aportación'))
    expect(f.getAllByRole('img')).toHaveLength(3)
    expect(f.queryByRole('button', { name: /Cambiar (Importe|Categoría|Cuenta)/ })).not.toBeInTheDocument()
  })

  it('si el servidor falla vuelve a enseñar lo que había', async () => {
    api.editarMovimientos.mockRejectedValue(new Error('fallo'))
    const user = await abrir()
    await user.click(boton('Cambiar Descripción de Mercado'))
    await user.keyboard('Plaza{Enter}')
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalled())
    expect(await screen.findByText('Mercado')).toBeInTheDocument()
    expect(screen.queryByText('Plaza')).not.toBeInTheDocument()
  })
})

describe('borrar, detalle y varios a la vez', () => {
  it('la papelera pide confirmación', async () => {
    const user = await abrir()
    await user.click(boton('Eliminar Hucha'))
    expect(await screen.findByText(/se borran en las dos cuentas/)).toBeInTheDocument()
    await user.click(boton('Cancelar'))
    expect(api.borrarMovimientos).not.toHaveBeenCalled()
    await user.click(boton('Eliminar Hucha'))
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(api.borrarMovimientos).toHaveBeenCalledWith([10]))
  })

  it('el panel edita con la lista a la vista y avisa si quedan cambios', async () => {
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    const panel = await screen.findByRole('dialog', { name: 'Detalle del movimiento' })
    expect(screen.getByRole('table')).toBeVisible()
    await user.clear(within(panel).getByLabelText('Importe'))
    await user.type(within(panel).getByLabelText('Importe'), '15')
    await user.click(boton('Ver el detalle de Café'))
    expect(await screen.findByText('Cambios sin guardar')).toBeInTheDocument()
    await user.click(boton('Seguir editando'))
    await user.click(within(panel).getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() =>
      expect(api.actualizarTransaccion).toHaveBeenCalledWith(1, 7, {
        tipoMovimiento: 'GASTO', categoriaId: 3, importe: 15, descripcion: 'Mercado', fecha: '2026-05-03',
      }),
    )
    // Guardado: sigue abierto y se pasa al siguiente sin que avise.
    await user.click(within(panel).getByRole('button', { name: 'Movimiento siguiente' }))
    await waitFor(() => expect(screen.getByRole('dialog')).toContainElement(screen.getByDisplayValue('Café')))
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument()
  })

  it('las flechas del panel pasan de uno a otro y se paran en los extremos', async () => {
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    expect(boton('Movimiento anterior')).toBeDisabled()
    await user.click(boton('Movimiento siguiente'))
    expect(await screen.findByDisplayValue('Café')).toBeInTheDocument()
    await user.type(within(screen.getByRole('dialog')).getByLabelText('Descripción'), '!')
    await user.click(boton('Movimiento anterior'))
    await user.click(await screen.findByRole('button', { name: 'Descartar' }))
    expect(await screen.findByDisplayValue('Mercado')).toBeInTheDocument()
  })

  it('desde el panel también se cambia de cuenta', async () => {
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    const panel = within(await screen.findByRole('dialog'))
    await user.click(panel.getByRole('button', { name: 'Cuenta' }))
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Ahorro' }))
    await user.click(panel.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.actualizarTransaccion).toHaveBeenCalledWith(1, 7, expect.objectContaining({ cuentaId: 2 })))
  })

  it('cambia varios a la vez y quita las marcas', async () => {
    const user = await abrir()
    await user.click(screen.getByLabelText('Marcar Mercado'))
    await user.click(screen.getByLabelText('Marcar Café'))
    await user.click(boton('Editar'))
    const panel = within(await screen.findByRole('dialog', { name: 'Editar 2 movimientos' }))
    expect(panel.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
    await user.click(panel.getByRole('button', { name: 'Categoría' }))
    await user.keyboard('edu{Enter}')
    await user.click(panel.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.editarMovimientos).toHaveBeenCalledWith([7, 8], { categoriaId: 12 }))
    await waitFor(() => expect(screen.queryByRole('toolbar')).not.toBeInTheDocument())
  })

  it('con gastos e ingresos mezclados no deja cambiar la categoría y dice por qué', async () => {
    const user = await abrir()
    await user.click(screen.getByLabelText('Marcar Mercado'))
    await user.click(screen.getByLabelText('Marcar Paga'))
    await user.click(boton('Editar'))
    const panel = within(await screen.findByRole('dialog'))
    expect(panel.getByRole('button', { name: 'Categoría' })).toBeDisabled()
    expect(panel.getByText(/gastos e ingresos mezclados/)).toBeInTheDocument()
    expect(panel.getByRole('button', { name: 'Cuenta' })).toBeEnabled()
  })
})

describe('añadir', () => {
  async function elegir(user: ReturnType<typeof userEvent.setup>, campo: string, opcion: string) {
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: campo }))
    // Select elige en mousedown, no en click.
    fireEvent.mouseDown(await screen.findByRole('option', { name: opcion }))
  }
  const importe = () => screen.getByPlaceholderText('0,00')
  const guardar = () => boton('Añadir movimiento')

  it('añade un gasto en la cuenta elegida y vuelve a pedir la lista', async () => {
    const user = await abrir('/movimientos?cuenta=2')
    await user.click(boton('+ Añadir movimiento'))
    await elegir(user, 'Categoría', 'Comida')
    await user.type(importe(), '20.35')
    await user.type(screen.getByPlaceholderText('Opcional'), 'Pan')
    const antes = api.movimientosPaginados.mock.calls.length
    await user.click(guardar())
    await waitFor(() =>
      expect(api.crearTransaccion).toHaveBeenCalledWith(2, {
        tipoMovimiento: 'GASTO', categoriaId: 3, importe: 20.35, descripcion: 'Pan', fecha: hoyISO(),
      }),
    )
    await waitFor(() => expect(screen.queryByPlaceholderText('0,00')).not.toBeInTheDocument())
    await waitFor(() => expect(api.movimientosPaginados.mock.calls.length).toBeGreaterThan(antes))
  })

  it('no envía nada sin importe o sin categoría', async () => {
    const user = await abrir()
    await user.click(boton('+ Añadir movimiento'))
    await user.click(guardar())
    expect(await screen.findByText('El importe debe ser mayor que 0.')).toBeInTheDocument()
    await user.type(importe(), '5')
    await user.click(guardar())
    expect(await screen.findByText('Indica una categoría.')).toBeInTheDocument()
    expect(api.crearTransaccion).not.toHaveBeenCalled()
  })

  it('crea la categoría si es nueva y la usa en el movimiento', async () => {
    const user = await abrir()
    await user.click(boton('+ Añadir movimiento'))
    await elegir(user, 'Categoría', '＋ Crear nueva categoría')
    await user.type(screen.getByPlaceholderText('Nombre de la nueva categoría'), 'Ocio')
    await user.type(importe(), '8')
    await user.click(guardar())
    await waitFor(() => expect(api.crearTransaccion).toHaveBeenCalled())
    expect(api.crearCategoria).toHaveBeenCalledWith({ nombre: 'Ocio', tipo: 'GASTO', origenIngreso: undefined })
    expect(api.crearTransaccion.mock.calls[0][1]).toMatchObject({ categoriaId: 20, importe: 8 })
  })

  it('si el servidor falla conserva lo escrito', async () => {
    api.crearTransaccion.mockRejectedValue(new Error('fallo'))
    const user = await abrir()
    await user.click(boton('+ Añadir movimiento'))
    await elegir(user, 'Categoría', 'Comida')
    await user.type(importe(), '20')
    await user.click(guardar())
    await waitFor(() => expect(api.crearTransaccion).toHaveBeenCalled())
    await waitFor(() => expect(guardar()).toBeEnabled())
    expect(importe()).toHaveValue(20)
  })
})

describe('en el móvil', () => {
  beforeEach(() => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ matches: query.includes('max-width'), addEventListener() {}, removeEventListener() {} }) as never,
    )
  })

  it('tocar un movimiento abre el detalle, y marcando varios lo marca', async () => {
    const user = userEvent.setup()
    renderApp(<Movimientos />, '/movimientos')
    await user.click(await screen.findByRole('button', { name: /^Mercado/ }))
    expect(ultimaBusqueda().size).toBe(25)
    expect(await screen.findByRole('dialog', { name: 'Detalle del movimiento' })).toBeInTheDocument()
    await user.click(boton('Cancelar'))
    await user.click(boton('Marcar varios'))
    await user.click(boton(/^Mercado/))
    expect(boton(/^Mercado/)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('toolbar')).toHaveTextContent('1 marcado')
  })
})

it('desde el buscador general busca en todas las fechas', async () => {
  lista([compra])
  renderApp(<Movimientos />, '/movimientos?q=merca')
  await waitFor(() =>
    expect(api.movimientosPaginados).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'merca', desde: undefined, hasta: undefined }),
    ),
  )
  expect(await screen.findByRole('searchbox')).toHaveValue('merca')
})

describe('pagos de recurrentes', () => {
  const luz = {
    id: 31, nombre: 'Luz', tipoPago: 'RECURRENTE', frecuencia: 'MENSUAL', tipoImporte: 'FIJO', active: true,
    fechaPrimerPago: '2026-05-10', importeActual: 12, historial: [{ id: 1, importe: 12, fechaVariacionImporte: '2026-05-10' }],
    periodos: [{ id: 1, fechaInicio: '2026-05-10', fechaFin: null, fechaUltimoPago: null }], pagos: [],
  }

  it('desde el detalle de un gasto se enlaza con el mes que paga', async () => {
    api.recurrentes.mockResolvedValue([luz] as never)
    const user = await abrir()
    await user.click(boton('Ver el detalle de Mercado'))
    await user.click(await screen.findByLabelText('Recurrente que paga'))
    // El mes anterior no sale: aún no se había dado de alta.
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Luz, mayo 2026', 'Luz, junio 2026'])
    await user.click(screen.getByRole('option', { name: 'Luz, mayo 2026' }))
    await user.click(boton('Enlazar'))
    await waitFor(() => expect(api.enlazarPagoRecurrente).toHaveBeenCalledWith(31, '2026-05', 7))
  })

  it('marca los que pagan un recurrente y deja quitar el enlace', async () => {
    lista([{ ...compra, pagoDe: { recurrenteId: 31, nombre: 'Luz', mes: '2026-04' } }, nomina])
    const user = await abrir()
    expect(within(fila('Mercado')).getByRole('img', { name: 'Pago de Luz, abril 2026' })).toBeInTheDocument()
    await user.click(boton('Ver el detalle de Mercado'))
    await user.click(boton('Quitar'))
    await waitFor(() => expect(api.desenlazarPagoRecurrente).toHaveBeenCalledWith(31, '2026-04', 7))
  })

  it('un ingreso no paga recurrentes', async () => {
    api.recurrentes.mockResolvedValue([luz] as never)
    const user = await abrir()
    await user.click(boton('Ver el detalle de Paga'))
    expect(screen.queryByText('Recurrente que paga')).toBeNull()
  })
})
