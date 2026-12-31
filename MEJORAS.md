# YouFinance — Lista de mejoras

Contrastada con el código el 30/12/2026. Al cerrar un punto, pásalo a la tabla del final con el archivo que lo demuestra.

Rutas: `back/` = `youFinance-back/src/main/java/com/example/finanzas/`, `front/` = `youFinance-front/src/`.

---

## 1. Seguridad

- **Registro**: pide un código de invitación (`back/config/InvitacionRegistro.java`).
- **Antes de abrir el registro al público** (solo si algún día se decide): política de privacidad y aviso legal, aviso de cookies (LSSI), contrato de encargado del tratamiento con el hosting, cifrado en tránsito y reposo, borrado de cuenta, 2FA, backups y plan ante brechas. Alternativa de menor riesgo: publicar solo el código para que cada uno se lo autoaloje.

---

## 2. Para el rediseño

Se dejan para cuando se cambien el diseño y la forma de interactuar, para no hacerlos dos veces.

- **Ingresos se desborda en móvil**: 55 px de más a 390 px de ancho (`front/pages/Ingresos.tsx` y su `.module.css`).
- **Traducciones**: `es`, `ca` y `en` cubren menú, login, logros, resumen, cabecera y títulos del dashboard y parte de Ajustes. El resto está escrito en castellano. Importes y fechas usan siempre `es-ES` (`front/lib/format.ts`), y los mensajes del back también van en castellano.
- **Cerrar con Esc y foco**: falta en el modal de feedback (`FeedbackModal.tsx`) y en los menús móviles (`front/components/layout/Topbar.tsx`).
- **Skeletons y borrado optimista**: siguen con "Cargando…" los widgets (`WidgetState.tsx`), Incidencias y la carga de cada página. Borrado optimista solo en inversiones, deudas y recurrentes.
- **Teclado**: las cabeceras para ordenar posiciones solo responden al ratón (`PosicionesTabla.tsx`). En movimientos ya va con teclado.
- **Contraste**: sin medir.
- **Presupuestos con alertas**: la barra cambia de color al 80 % y al 100 %, sin aviso fuera de esa pantalla.
- **Multimoneda y tema**: elegir €, $ o £ solo cambia el símbolo, no convierte. El tema no sigue el del sistema.
- **Etiquetas en movimientos**: solo hay descripción libre.
- **Componentes compartidos**: quedan copias propias en Movimientos (tarjetas), Deudas (gráfico) y Presupuestos (pestañas).
- **Modo impresión** de informes.

---

## 3. Pendiente

- **Borrar o editar el movimiento de un pago de deuda** no corrige lo pagado de la deuda: el formulario lo avisa, pero hay que ajustarlo a mano. Para que sea automático habría que guardar a qué deuda pertenece cada movimiento.
- **Aportar a una inversión sin cuenta** no toca ningún saldo, porque no hay de dónde descontar. Se deja así a propósito.
- **Importar extractos en PDF**: hace falta uno real de ejemplo. El CSV ya se importa.
- **Test de arranque del back** (`FinanzasApplicationTests.java`): necesita MySQL, así que no se ejecuta con los demás.

---

## 4. Decisión abierta: Config Server

`youFinance-config` no se usa: el back no tiene la dependencia (`youFinance-back/pom.xml`) ni en la carpeta está el proyecto del servidor. Tampoco serviría tal cual: los nombres de sus variables no coinciden con `render.yaml` y a PRO y UAT les faltan bloques.

**Propuesta**: archivar el repo y seguir con variables en Render. Sería un tercer servicio que debe arrancar antes que los back, y en el plan gratuito se duerme.

---

## 5. Hecho o descartado

| Punto | Estado | Dónde se ve |
|---|---|---|
| Título del widget de ingresos | Hecho | `front/i18n/locales/` |
| Saldar una deuda con intereses | Hecho: se puede pagar hasta el total con intereses | `back/dto/Deuda/DeudaDTO.java` |
| Tipo y familia de la categoría en los movimientos | Hecho | `back/service/impl/CuentaServiceImpl.java` |
| Gastos fijos de meses pasados | Hecho: lo dado de baja cuenta en los meses en que se pagó | `back/model/Gastos/GastoRecurrenteEntity.java` |
| Editar una categoría sin clasificar | Hecho: pide la familia | `front/components/ajustes/CategoriasManager.tsx` |
| Motivo de los errores de acceso | Hecho: llega al front | `back/config/GlobalExceptionHandler.java` |
| Pagar una deuda desde una cuenta | Hecho: crea el gasto y suma a lo pagado | `back/service/impl/DeudaServiceImpl.java`, `front/components/deudas/PagarDeudaModal.tsx` |
| Cuota real de deuda | Hecho: solo se estima si no tiene cuota; las saldadas no cuentan | `DeudaServiceImpl.java`, `DashboardServiceImpl.java` |
| Tipo de deuda | Hecho; las antiguas quedan sin clasificar | `V14__deuda_tipo.sql`, `front/lib/tiposDeuda.ts` |
| Idioma válido | Hecho: solo es, ca o en | `back/dto/user/UpdatePreferencesRequest.java` |
| Resumen del dashboard en una petición | Hecho: antes eran cinco | `back/controller/DashboardController.java` |
| Datos que no se refrescaban tras un movimiento | Hecho: ingresos, histórico y rango | `front/hooks/useFinance.ts` |
| Fecha de hoy de madrugada | Hecho: usa la fecha local | `front/lib/fecha.ts` |
| Peso inicial | Hecho: ningún archivo pasa de 184 kB (antes, uno de 681 kB) | `front/App.tsx`, `youFinance-front/vite.config.ts` |
| Caché por recurso | Hecho: categorías 5 min, rango 60 s, resto 30 s | `front/hooks/useFinance.ts` |
| Importar movimientos desde un CSV | Hecho, eligiendo las categorías de la app | `back/service/impl/ImportacionServiceImpl.java`, `front/pages/ImportarMovimientos.tsx` |
| Exportar a CSV | Hecho, con los filtros puestos | `front/lib/exportarCsv.ts` |
| Tests | Hecho: servicios del back, y en el front cálculos, entrar, movimientos y pago de deudas | `youFinance-back/src/test/`, `front/**/*.test.ts(x)` |
| ESLint, README y `Placeholder.tsx` | Hecho | `youFinance-front/eslint.config.js` |
| Ingresos por familia (plan completo) | Hecho; `PLAN_ingresos_por_familia.md` se puede archivar | `front/pages/Ingresos.tsx`, `back/controller/IngresoController.java` |
| Roles del registro | Hecho: basta con estar autenticado | `back/config/SecurityConfig.java` |
| Borrar movimientos, deudas, inversiones y recurrentes | Hecho | `DELETE` en los controladores de `back/controller/` y botones en cada sección |
| Sección de Nóminas | Hecho, como Ingresos | `front/pages/Ingresos.tsx` |
| Registrar pago de recurrentes | Descartado a propósito: los pagos se calculan | `youFinance-back/CLAUDE.md` |
| Histórico de patrimonio | Hecho: foto mensual | `back/scheduler/PatrimonioSnapshotScheduler.java` |
| Endpoint global de transacciones y paginación | Hecho | `back/controller/TransaccionController.java` |
| Recalcular saldo al editar o borrar | Hecho: el saldo se calcula, no se guarda | `back/service/impl/CuentaServiceImpl.java` |
| Confirmación al borrar y avisos | Hecho | `front/components/ui/ConfirmProvider.tsx`, `front/lib/notify.ts` |
| Estados vacíos con acción | Hecho | `front/components/ui/EmptyState.tsx` |
| Ordenar tablas y paginar | Hecho en movimientos; en posiciones, solo ordenar | `TablaMovimientos.tsx`, `PosicionesTabla.tsx` |
| Campo de importe con símbolo | Hecho | `front/components/ui/MoneyInput.tsx` |
| Importes negativos colados | Hecho: la API los rechaza y el signo lo pone el back | `back/dto/cuenta/TransaccionDTO.java`, `CuentaServiceImpl.java` |
| Token fuera de `localStorage` | Hecho: cookie httpOnly y CSRF | `back/config/AuthCookies.java` |
| CORS en Spring | Hecho | `back/config/SecurityConfig.java` |
| ErrorBoundary y errores centralizados | Hecho | `front/components/ui/ErrorBoundary.tsx`, `front/lib/api.ts` |
| Una sola pantalla de movimientos | Hecho: todas las cuentas, con filtros combinables, edición en la tabla, panel y varios a la vez | `front/pages/Movimientos.tsx`, `front/components/movimientos/` |
| Tablas en móvil | Hecho: tarjetas apiladas | `front/styles/global.css`, `Movimientos.module.css` |
