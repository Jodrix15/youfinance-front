import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { financeApi } from '@/lib/finance'
import { MESES_LARGOS, mayuscula } from '@/lib/recurrentes'
import { renderApp } from '@/test/render'
import Recurrentes from './Recurrentes'

vi.mock('@/lib/finance', () => ({
  prestamosApi: { todos: async () => [] },
  authApi: {},
  userApi: {},
  financeApi: {
    recurrentes: vi.fn(),
    deudas: vi.fn(),
    categorias: vi.fn(),
    crearCategoria: vi.fn(),
    crearRecurrente: vi.fn(),
    actualizarRecurrente: vi.fn(),
    nuevoPrecioRecurrente: vi.fn(),
    removeRecurrente: vi.fn(),
    cuentas: vi.fn(),
    apuntarPagoRecurrente: vi.fn(),
    enlazarPagoRecurrente: vi.fn(),
    desenlazarPagoRecurrente: vi.fn(),
    candidatosPagoRecurrente: vi.fn(),
    sugerenciasPagos: vi.fn(),
  },
}))
vi.mock('react-chartjs-2', () => ({ Line: () => null }))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }))
const api = vi.mocked(financeApi)

// Alta hace dos años: así todos los meses del año en curso tienen pagos.
const anio = new Date().getFullYear()
const alta = `${anio - 2}-11-14`
const base = {
  active: true, frecuencia: 'MENSUAL', tipoImporte: 'FIJO', tipoPago: 'RECURRENTE', categoriaId: 1, categoriaNombre: 'Casa',
  fechaPrimerPago: alta, fechaFin: null, fechaProximoPago: `${anio + 1}-11-14`,
  periodos: [{ id: 1, fechaInicio: alta, fechaFin: null, fechaUltimoPago: null }],
}
const con = (importe: number) => ({ importeActual: importe, historial: [{ id: 1, importe, fechaVariacionImporte: alta }] })
const alquiler = { ...base, ...con(700), id: 1, nombre: 'Alquiler' }
const seguro = { ...base, ...con(380), id: 2, nombre: 'Seguro del coche', frecuencia: 'ANUAL' }
const luz = { ...base, ...con(60), id: 3, nombre: 'Luz', tipoImporte: 'VARIABLE' }
const musica = { ...base, ...con(11), id: 4, nombre: 'Música', tipoPago: 'SUSCRIPCION' }

function abrir(ruta: string) {
  const user = userEvent.setup()
  renderApp(
    <Routes>
      <Route path="/recurrentes/:vista?" element={<Recurrentes />} />
    </Routes>,
    ruta,
  )
  return user
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset())
  api.recurrentes.mockResolvedValue([alquiler, seguro, luz, musica] as never)
  api.categorias.mockResolvedValue([{ id: 1, nombre: 'Casa', tipo: 'GASTO', origenIngreso: null, color: null }] as never)
  api.crearRecurrente.mockResolvedValue({} as never)
  api.actualizarRecurrente.mockResolvedValue({} as never)
  api.nuevoPrecioRecurrente.mockResolvedValue({} as never)
  api.removeRecurrente.mockResolvedValue(undefined as never)
  api.cuentas.mockResolvedValue([
    { id: 8, nombreCuenta: 'Broker', tipo: 'INVERSION' },
    { id: 9, nombreCuenta: 'Nómina', tipo: 'CORRIENTE' },
  ] as never)
  api.sugerenciasPagos.mockResolvedValue([])
  api.candidatosPagoRecurrente.mockResolvedValue([])
  api.apuntarPagoRecurrente.mockResolvedValue({} as never)
  api.enlazarPagoRecurrente.mockResolvedValue({} as never)
  api.desenlazarPagoRecurrente.mockResolvedValue(undefined)
})

describe('pestañas', () => {
  it('salen en el orden pedido y cada una enseña lo suyo', async () => {
    const user = abrir('/recurrentes')
    expect(await screen.findByRole('button', { name: /^Alquiler\s*Casa/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Música\s*Casa/ })).toBeNull()
    expect(within(screen.getByRole('navigation')).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Recurrentes', 'Suscripciones', 'Deudas', 'Calendario',
    ])
    await user.click(screen.getByRole('link', { name: 'Suscripciones' }))
    expect(screen.getByRole('button', { name: /^Música\s*Casa/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Alquiler\s*Casa/ })).toBeNull()
  })
})

it('un enlace puede abrir el detalle de un pago', async () => {
  abrir('/recurrentes?pago=2')
  expect(await screen.findByRole('dialog', { name: /Seguro del coche/ })).toBeInTheDocument()
})

describe('calendario', () => {
  it('enseña los anuales en su mes, sin abrir nada, y no los mensuales', async () => {
    abrir('/recurrentes/calendario')
    const nov = await screen.findByRole('region', { name: `Noviembre ${anio}` })
    expect(within(nov).getByRole('button', { name: /Seguro del coche/ })).toBeInTheDocument()
    expect(nov).not.toHaveTextContent('Alquiler')
    expect(nov).toHaveTextContent('3 mensuales (1 por apuntar)')
    expect(screen.getAllByText('Seguro del coche')).toHaveLength(1)
  })

  it('al pulsar un mes abre una ventana con todos sus pagos', async () => {
    const user = abrir('/recurrentes/calendario')
    await user.click(await screen.findByRole('button', { name: 'Ver los pagos de noviembre' }))
    const v = screen.getByRole('dialog', { name: 'Pagos del mes' })
    for (const nombre of ['Seguro del coche', 'Alquiler', 'Música']) expect(v).toHaveTextContent(nombre)
    expect(v).toHaveTextContent('Sin contar 1 por apuntar')
    expect(v).toHaveTextContent(/1\.?091,00/)
  })

  it('desde el mes se abre la ficha, y al cerrarla se vuelve al mismo mes', async () => {
    const user = abrir('/recurrentes/calendario')
    await user.click(await screen.findByRole('button', { name: 'Ver los pagos de noviembre' }))
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(screen.getByText(`Diciembre ${anio}`)).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^14\s*Alquiler/ }))
    expect(screen.getByRole('dialog', { name: 'Alquiler' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(within(screen.getByRole('dialog')).getByText(`Diciembre ${anio}`)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('filtra por tipo y por anuales', async () => {
    const user = abrir('/recurrentes/calendario')
    const nov = await screen.findByRole('region', { name: `Noviembre ${anio}` })
    await user.click(screen.getByRole('checkbox', { name: 'Solo anuales' }))
    expect(nov).not.toHaveTextContent('mensuales')
    await user.click(screen.getByRole('checkbox', { name: 'Solo anuales' }))
    await user.click(screen.getByRole('button', { name: 'Suscripciones' }))
    expect(nov).toHaveTextContent('1 mensual')
    expect(nov).not.toHaveTextContent('Seguro')
  })

  it('la vista de un mes enseña cada pago en su día', async () => {
    const user = abrir('/recurrentes/calendario')
    await user.click(await screen.findByRole('button', { name: 'Un mes' }))
    expect(screen.getByText(`${mayuscula(MESES_LARGOS[new Date().getMonth()])} ${anio}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Alquiler, 700/ }))
    expect(screen.getByRole('dialog', { name: /^Alquiler · / })).toBeInTheDocument()
  })
})

describe('fichas y formularios', () => {
  it('un cambio de precio se guarda con su fecha y vuelve a la ficha', async () => {
    const user = abrir('/recurrentes')
    await user.click(await screen.findByRole('button', { name: /^Alquiler\s*Casa/ }))
    await user.click(screen.getByRole('button', { name: 'Nuevo precio' }))
    const v = screen.getByRole('dialog', { name: 'Nuevo precio · Alquiler' })
    await user.type(within(v).getAllByRole('spinbutton')[0], '720')
    await user.click(within(v).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.nuevoPrecioRecurrente).toHaveBeenCalledWith(1, expect.objectContaining({ importe: 720 })))
    expect(await screen.findByRole('dialog', { name: 'Alquiler' })).toBeInTheDocument()
  })

  it('un variable apunta el importe del mes con el día de cobro', async () => {
    const user = abrir('/recurrentes')
    await user.click(await screen.findByRole('button', { name: /^Luz\s*Casa/ }))
    await user.click(screen.getByRole('button', { name: 'Importe del mes' }))
    const v = screen.getByRole('dialog', { name: 'Importe del mes · Luz' })
    await user.type(within(v).getByRole('spinbutton'), '48.2')
    await user.click(within(v).getByRole('button', { name: 'Guardar' }))
    const mes = String(new Date().getMonth() + 1).padStart(2, '0')
    await waitFor(() =>
      expect(api.nuevoPrecioRecurrente).toHaveBeenCalledWith(3, { importe: 48.2, fechaVariacionImporte: `${anio}-${mes}-14` }),
    )
  })

  it('editar sin tocar el precio no manda ningún precio', async () => {
    const user = abrir('/recurrentes/suscripciones')
    await user.click(await screen.findByRole('button', { name: /^Música\s*Casa/ }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const nombre = screen.getByLabelText('Nombre')
    await user.clear(nombre)
    await user.type(nombre, 'Radio')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(api.actualizarRecurrente).toHaveBeenCalled())
    const [id, cuerpo] = api.actualizarRecurrente.mock.calls[0]
    expect(id).toBe(4)
    expect(cuerpo).toMatchObject({ nombre: 'Radio', tipoPago: 'SUSCRIPCION', tipoImporte: 'FIJO', active: true })
    expect(cuerpo.importeInicial).toBeUndefined()
  })

  it('desde Suscripciones se añade una suscripción', async () => {
    const user = abrir('/recurrentes/suscripciones')
    await user.click(await screen.findByRole('button', { name: '+ Añadir suscripción' }))
    const v = screen.getByRole('dialog', { name: 'Nueva suscripción' })
    await user.click(within(v).getByRole('button', { name: 'Añadir' }))
    expect(v).toHaveTextContent('Indica el nombre.')
    expect(api.crearRecurrente).not.toHaveBeenCalled()
  })

  it('el interruptor da de baja sin abrir la ficha', async () => {
    const user = abrir('/recurrentes')
    await user.click(await screen.findByLabelText('Alquiler: activo'))
    await waitFor(() => expect(api.actualizarRecurrente).toHaveBeenCalledWith(1, expect.objectContaining({ active: false })))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('eliminar pide confirmación', async () => {
    const user = abrir('/recurrentes')
    await user.click(await screen.findByRole('button', { name: /^Alquiler\s*Casa/ }))
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(api.removeRecurrente).not.toHaveBeenCalled()
    // La ficha sigue debajo: la confirmación es la última ventana abierta.
    expect(await screen.findByText('Eliminar Alquiler')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Eliminar' }).at(-1)!)
    await waitFor(() => expect(api.removeRecurrente).toHaveBeenCalledWith(1))
  })
})

describe('pagos', () => {
  const recibo = {
    transaccionId: 77, fecha: `${anio}-01-15`, importe: 700, descripcion: 'RECIBO ALQUILER',
    categoriaNombre: 'Casa', cuentaNombre: 'Nómina', sugerido: true,
  }
  const pagado = {
    ...alquiler,
    pagos: [{ mes: `${anio}-01`, transaccionId: 77, fecha: `${anio}-01-15`, importe: 710, cuentaId: 9, cuentaNombre: 'Nómina', descripcion: 'RECIBO ALQUILER' }],
  }
  async function abrirEnero() {
    const user = abrir('/recurrentes/calendario')
    await user.click(await screen.findByRole('button', { name: 'Ver los pagos de enero' }))
    return user
  }

  it('lo pasado sin movimiento sale sin enlazar, nunca como impagado', async () => {
    // El día 14 de enero del año pasado ya ha pasado seguro.
    const user = abrir('/recurrentes/calendario')
    await user.click(await screen.findByRole('button', { name: 'Año anterior' }))
    await user.click(screen.getByRole('button', { name: 'Ver los pagos de enero' }))
    const v = screen.getByRole('dialog')
    expect(within(v).getByRole('button', { name: 'Alquiler: sin enlazar' })).toBeInTheDocument()
    expect(v).toHaveTextContent('no quiere decir que no se pagara')
    expect(v).not.toHaveTextContent(/impagado|vencido/i)
  })

  it('un mes pagado cuenta lo pagado y se puede quitar el enlace', async () => {
    api.recurrentes.mockResolvedValue([pagado, luz] as never)
    const user = await abrirEnero()
    expect(screen.getByRole('dialog')).toHaveTextContent('Pagado 710,00')
    await user.click(screen.getByRole('button', { name: 'Alquiler: pagado' }))
    const v = screen.getByRole('dialog', { name: `Alquiler · enero ${anio}` })
    expect(v).toHaveTextContent('RECIBO ALQUILER')
    await user.click(within(v).getByRole('button', { name: 'Quitar el enlace' }))
    await waitFor(() => expect(api.desenlazarPagoRecurrente).toHaveBeenCalledWith(1, `${anio}-01`, undefined))
  })

  it('la sugerencia no enlaza nada hasta que se confirma', async () => {
    api.sugerenciasPagos.mockResolvedValue([{ recurrenteId: 1, movimiento: recibo }])
    const user = await abrirEnero()
    const si = await screen.findByRole('button', { name: 'Sí, es el pago de Alquiler' })
    expect(api.enlazarPagoRecurrente).not.toHaveBeenCalled()
    await user.click(si)
    await waitFor(() => expect(api.enlazarPagoRecurrente).toHaveBeenCalledWith(1, `${anio}-01`, 77))
  })

  it('si ya hay un movimiento parecido propone enlazarlo antes que apuntar otro', async () => {
    api.candidatosPagoRecurrente.mockResolvedValue([recibo, { ...recibo, transaccionId: 78, descripcion: 'Cena', sugerido: false }])
    const user = await abrirEnero()
    await user.click(screen.getByRole('button', { name: /^Alquiler: / }))
    const v = screen.getByRole('dialog', { name: `Alquiler · enero ${anio}` })
    expect(await within(v).findByRole('radio', { name: /RECIBO ALQUILER/ })).toBeChecked()
    await user.click(within(v).getByRole('radio', { name: /Cena/ }))
    await user.click(within(v).getByRole('button', { name: 'Enlazar' }))
    await waitFor(() => expect(api.enlazarPagoRecurrente).toHaveBeenCalledWith(1, `${anio}-01`, 78))
    expect(api.apuntarPagoRecurrente).not.toHaveBeenCalled()
  })

  it('apuntar uno nuevo propone el importe y una cuenta corriente', async () => {
    const user = abrir('/recurrentes')
    await user.click(await screen.findByRole('button', { name: /^Alquiler: / }))
    const v = screen.getByRole('dialog', { name: /^Alquiler · / })
    const importe = await within(v).findByLabelText('Importe')
    expect(importe).toHaveValue(700)
    await user.clear(importe)
    await user.type(importe, '705')
    await user.click(within(v).getByRole('button', { name: 'Apuntar el gasto' }))
    const mes = `${anio}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
    await waitFor(() =>
      expect(api.apuntarPagoRecurrente).toHaveBeenCalledWith(1, {
        mes, cuentaId: 9, importe: 705, fecha: expect.stringContaining(mes),
      }),
    )
  })
})

describe('deudas', () => {
  const deuda = {
    importe: 9000, importeTotal: 10000, cantidadPagada: 4000, cantidadPendiente: 6000, acreedor: 'Banco', interes: 5,
    frecuencia: 'MENSUAL', fechaInicio: alta, fechaVencimiento: `${anio + 2}-11-14`, tipo: 'COCHE',
  }

  it('resume las cuotas y cada una lleva a su deuda', async () => {
    api.deudas.mockResolvedValue([
      { ...deuda, id: 1, nombreDeuda: 'Coche', cuota: 210 },
      { ...deuda, id: 2, nombreDeuda: 'Máster', cuota: 90 },
      { ...deuda, id: 3, nombreDeuda: 'Tarjeta', cuota: 0 },
      { ...deuda, id: 4, nombreDeuda: 'Saldada', cuota: 500, cantidadPendiente: 0 },
    ] as never)
    abrir('/recurrentes/deudas')
    const grupo = await screen.findByRole('region', { name: 'Mensuales' })
    expect(grupo).toHaveTextContent('2 cuotas, 300,00')
    expect(within(grupo).getByRole('link', { name: /^Coche/ })).toHaveAttribute('href', '/deudas?deuda=1')
    expect(screen.getByText(/fuera de este resumen: Tarjeta/)).toBeInTheDocument()
    expect(screen.queryByText('Saldada')).toBeNull()
    expect(screen.getByRole('link', { name: 'Gestionar deudas' })).toHaveAttribute('href', '/deudas')
    expect(screen.queryByRole('button', { name: /Añadir/ })).toBeNull()
  })

  it('sin cuotas lo dice y manda a Deudas', async () => {
    api.deudas.mockResolvedValue([])
    abrir('/recurrentes/deudas')
    expect(await screen.findByText(/No tienes deudas por pagar/)).toBeInTheDocument()
  })
})
