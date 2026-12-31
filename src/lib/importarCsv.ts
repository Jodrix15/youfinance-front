import { api } from './api'

/** Gasto o ingreso ya apuntado en otra cuenta que puede ser la otra mitad: mismo importe, signo contrario y pocos días. */
export interface Pareja {
  cuentaId: number
  movimientoId: number
  fecha: string
  descripcion: string | null
  categoria: string | null
}

/** Movimiento leído del CSV, todavía sin guardar. */
export interface MovimientoLeido {
  linea: number
  fecha: string // yyyy-MM-dd
  descripcion: string
  // Con signo: negativo si el dinero sale de la cuenta.
  importe: number
  // El banco dice que es de una hucha, aunque no diga cuál.
  deHucha: boolean
  // Ya hay en la cuenta un movimiento que parece el mismo.
  posibleRepetido: boolean
  parejas: Pareja[]
  // La cuenta que se pidió recordar para esta descripción.
  recordada: { id: number; cuentaId: number } | null
}

export interface LecturaCsv {
  movimientos: MovimientoLeido[]
  // Líneas del archivo que el backend ha dejado fuera, con el motivo.
  avisos: string[]
}

/** Lleva categoría, la otra cuenta (transferencia) o una hucha, que ya existe o se crea aquí: solo una cosa. */
export interface LineaImportar {
  fecha: string
  importe: number
  descripcion?: string
  categoriaId?: number
  otraCuentaId?: number
  huchaId?: number
  huchaNueva?: string
  // Gasto o ingreso de la otra cuenta que pasa a ser esta transferencia.
  parejaId?: number
  recordar?: boolean
}

export interface CuentaImportar {
  cuentaId: number
  huchasNuevas: { nombre: string; guardado: number }[]
  movimientos: LineaImportar[]
}

export const importacionApi = {
  olvidar: (cuentaId: number, id: number) => api.delete(`/api/cuenta/${cuentaId}/importacion/recordadas/${id}`),
  leer: (cuentaId: number, archivo: File) => {
    const form = new FormData()
    form.append('archivo', archivo)
    // postForm: con el Content-Type JSON por defecto axios convertiría el archivo a JSON.
    return api
      .postForm<LecturaCsv>(`/api/cuenta/${cuentaId}/importacion/lectura`, form)
      .then((r) => r.data)
  },
  /** Todas las cuentas y las huchas nuevas juntas: o entra todo o no entra nada. */
  importar: (cuentas: CuentaImportar[]) =>
    api.post<{ importados: number }>('/api/importacion', { cuentas }).then((r) => r.data),
}
