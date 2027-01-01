/**
 * En local y en UAT, no en PRO. Solo para ayudas que sirven para probar la app: nunca
 * para nada que afecte a los datos.
 */
export function esEntornoDePruebas(host = window.location.hostname): boolean {
  return ['localhost', '127.0.0.1'].includes(host) || host.startsWith('you-finance-git-develop')
}
