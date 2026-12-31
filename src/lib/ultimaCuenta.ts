// Última cuenta corriente en la que se apuntó algo: es la que se propone al
// añadir desde fuera de una cuenta. No lleva el usuario en la clave porque una
// cuenta que no sea suya no aparece en su lista y se ignora.
const ULTIMA_CUENTA = 'yf-ultima-cuenta'

export function leerUltimaCuenta(): number | null {
  try {
    return Number(localStorage.getItem(ULTIMA_CUENTA)) || null
  } catch {
    return null
  }
}

export function guardarUltimaCuenta(id: number) {
  try {
    localStorage.setItem(ULTIMA_CUENTA, String(id))
  } catch {
    // Sin persistencia (modo privado); se propondrá la primera cuenta.
  }
}
