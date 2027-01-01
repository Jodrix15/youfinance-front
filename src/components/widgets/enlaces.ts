import { claveMes, diasDelMes, type Mes } from '@/lib/gastos'

/** Movimientos, con los gastos de ese mes ya filtrados. */
export const gastosDelMes = (mes: Mes) =>
  `/movimientos?tipo=GASTO&desde=${claveMes(mes)}-01&hasta=${claveMes(mes)}-${diasDelMes(mes)}`
