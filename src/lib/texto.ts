/** Para comparar textos sin que importen las tildes ni las mayúsculas. */
export const sinAcentos = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
