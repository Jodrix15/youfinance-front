import type { Role } from '@/types/api'
import { api } from './api'

export interface Usuario {
  id: string
  username: string
  role: Role
}

/** Solo para el administrador: el back rechaza a los demás. */
export const adminApi = {
  usuarios: () => api.get<Usuario[]>('/api/admin/usuarios').then((r) => r.data),
  contrasenaTemporal: (id: string, contrasenaAdmin: string) =>
    api
      .post<{ contrasena: string }>(`/api/admin/usuarios/${id}/contrasena-temporal`, {
        contrasenaAdmin,
      })
      .then((r) => r.data.contrasena),
}
