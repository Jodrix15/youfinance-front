import type { TipoDeuda } from '@/types/api'

export const TIPOS_DEUDA: { value: TipoDeuda; label: string }[] = [
  { value: 'HIPOTECA', label: 'Hipoteca' },
  { value: 'PRESTAMO_PERSONAL', label: 'Préstamo personal' },
  { value: 'COCHE', label: 'Coche' },
  { value: 'ESTUDIOS', label: 'Estudios' },
  { value: 'TARJETA', label: 'Tarjeta de crédito' },
  { value: 'FAMILIAR', label: 'Familia o amigos' },
  { value: 'OTRO', label: 'Otro' },
]

export const tipoDeudaLabel = (t: TipoDeuda | null | undefined) =>
  TIPOS_DEUDA.find((x) => x.value === t)?.label ?? null
