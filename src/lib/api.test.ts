import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { api, apiErrorMessage } from './api'
import { USER_KEY } from './sesion'

const original = api.defaults.adapter

/** El servidor responde siempre con este estado; devuelve las peticiones recibidas. */
function servidor(status: number) {
  const recibidas: InternalAxiosRequestConfig[] = []
  api.defaults.adapter = async (config) => {
    recibidas.push(config)
    const response = { status, data: {}, headers: {}, config, statusText: '' } as AxiosResponse
    if (status >= 400) throw new AxiosError('error', undefined, config, null, response)
    return response
  }
  return recibidas
}

const error = (status: number, data: unknown = {}) =>
  new AxiosError('error', undefined, undefined, null, { status, data } as AxiosResponse)

afterEach(() => {
  api.defaults.adapter = original
  document.cookie = 'XSRF-TOKEN=; max-age=0'
})

describe('peticiones', () => {
  it('manda el token CSRF al escribir y no al leer', async () => {
    document.cookie = 'XSRF-TOKEN=abc'
    const recibidas = servidor(200)
    await api.post('/api/cuenta', {})
    await api.get('/api/cuenta')
    expect(recibidas[0].headers.get('X-XSRF-TOKEN')).toBe('abc')
    expect(recibidas[1].headers.get('X-XSRF-TOKEN')).toBeUndefined()
  })
})

describe('sesión caducada', () => {
  beforeEach(() => {
    localStorage.setItem(USER_KEY, '{}')
    // jsdom no navega: avisa por consola en vez de ir a /login.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('un 401 olvida el perfil guardado para que el login no rebote', async () => {
    servidor(401)
    await expect(api.get('/api/cuenta')).rejects.toThrow()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
  })

  it('un 401 al entrar o un 403 no la tocan', async () => {
    servidor(401)
    await expect(api.post('/api/auth/login', {})).rejects.toThrow()
    servidor(403)
    await expect(api.get('/api/feedback')).rejects.toThrow()
    expect(localStorage.getItem(USER_KEY)).toBe('{}')
  })
})

describe('mensajes de error', () => {
  it('enseña el motivo que da el servidor', () => {
    expect(apiErrorMessage(error(400, { detail: 'Fecha no válida' }))).toBe('Fecha no válida')
    expect(apiErrorMessage(error(403, { message: 'No es tuya' }))).toBe('No es tuya')
  })

  it('sin motivo explica qué pasa', () => {
    expect(apiErrorMessage(error(429))).toMatch(/Demasiados intentos/)
    expect(apiErrorMessage(error(401))).toMatch(/sesión/)
    expect(apiErrorMessage(new Error('x'))).toBe('Ha ocurrido un error inesperado.')
  })
})
