import { api } from './api'

/** Movimiento leído del CSV, todavía sin guardar. */
export interface MovimientoLeido {
  linea: number
  fecha: string // yyyy-MM-dd
  descripcion: string
  // Con signo: negativo si el dinero sale de la cuenta.
  importe: number
  // Ya hay en la cuenta un movimiento que parece el mismo.
  posibleRepetido: boolean
}

export interface LecturaCsv {
  movimientos: MovimientoLeido[]
  // Líneas del archivo que el backend ha dejado fuera, con el motivo.
  avisos: string[]
}

/** Lleva categoría, la otra cuenta (transferencia) o una hucha de la cuenta: solo una de las tres. */
export interface LineaImportar {
  fecha: string
  importe: number
  descripcion?: string
  categoriaId?: number
  otraCuentaId?: number
  huchaId?: number
}

export const importacionApi = {
  leer: (cuentaId: number, archivo: File) => {
    const form = new FormData()
    form.append('archivo', archivo)
    // postForm: con el Content-Type JSON por defecto axios convertiría el archivo a JSON.
    return api
      .postForm<LecturaCsv>(`/api/cuenta/${cuentaId}/importacion/lectura`, form)
      .then((r) => r.data)
  },
  importar: (cuentaId: number, movimientos: LineaImportar[]) =>
    api
      .post<{ importados: number }>(`/api/cuenta/${cuentaId}/importacion`, { movimientos })
      .then((r) => r.data),
}
