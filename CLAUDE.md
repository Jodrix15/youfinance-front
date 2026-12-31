# youFinance-front

React 18, TypeScript, Vite, React Query, axios, Chart.js e i18next.

## Comandos
- Desarrollo: `npm run dev` (puerto 5173; redirige `/api` al back en el 8080)
- Verificar: `npm run build` (tipos y build). Pásalo antes de dar algo por hecho.
- Tests: `npm test`. Lint: `npm run lint`.

## Dónde está cada cosa
- `src/pages`: una página por sección, con su `.module.css`.
- `src/components/ui`: componentes comunes. Mira aquí antes de crear uno nuevo.
- `src/components/widgets`: widgets del dashboard. Los nuevos se registran en `registry.tsx`.
- `src/lib/finance.ts`: llamadas a la API. `src/hooks/useFinance.ts`: hooks de React Query.
- `src/types/api.ts`: tipos espejo de los DTO del back. Si cambia un DTO, cambia aquí.
- `src/i18n/locales`: textos en `es`, `ca` y `en`. Una clave nueva va en los tres.

## Formularios
Todos los de alta y edición van en modal, nunca inline. Referencia: `src/components/recurrentes/FormularioPago.tsx`.
- Estado: `formOpen` y `editId` (`null` = alta).
- `Modal` de `components/ui`, con `<form id={FORM_ID}>` en el cuerpo y Cancelar + Guardar en el footer; Guardar se enlaza con `form={FORM_ID}`.
- Botón "+ Añadir X" a la derecha del título del bloque.
- Importes con `MoneyInput`, desplegables con `Select`.
- Confirmaciones de borrado con `useConfirm`. Avisos con `notifyOk` y `notifyError`.

## Reglas
- El front no decide reglas de negocio. Activar o dar de baja un recurrente se hace con el `Toggle` de la tarjeta y lo resuelve el back; el modal solo edita datos.
- En Cuentas se ve todo (corrientes, inversiones y deudas) y se cambia nombre, grupo y si cuenta en el patrimonio. Las posiciones se gestionan en Inversiones y los datos de una deuda, en Deudas.
- En Inversiones todo se ve y se cambia en el panel lateral (`PanelInversiones`), no en ventanas. Se abre desde fuera con `/inversiones?cuenta=ID` o `?posicion=ID`.
- El valor de una posición con cantidad lo calcula el back (cantidad × precio): no se escribe. Una variación null es «no se sabe» y se pinta «—», nunca 0 %.
- Un valor null del patrimonio pasado es «no se sabe»: se deja el hueco, nunca se pinta como 0.
- Un recurrente solo sale como pagado si está enlazado con su movimiento. Lo pasado sin enlazar es «Sin enlazar», nunca impagado. El enlace lo hace o lo confirma siempre el usuario.
- El token va en una cookie httpOnly: no lo guardes en `localStorage`.
- No edites `dist/` ni los `vite.config.ts.timestamp-*.mjs`: se generan solos.

## Documentación
- `MEJORAS.md` es la lista de pendientes, con puntos ya hechos. Contrástala con el código.
