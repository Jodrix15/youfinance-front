# youFinance-front

React 18, TypeScript, Vite, React Query, axios, Chart.js e i18next.

## Comandos
- Desarrollo: `npm run dev` (puerto 5173; redirige `/api` al back en el 8080)
- Verificar: `npm run build` (tipos y build). Pásalo antes de dar algo por hecho.
- Tests: `npm test`. Lint: `npm run lint`.

## Dónde está cada cosa
- `src/pages`: una página por sección, con su `.module.css`.
- `src/components/ui`: componentes comunes. Mira aquí antes de crear uno nuevo. Si una segunda sección necesita algo que vive en otra, muévelo aquí en vez de copiarlo.
- `src/components/widgets`: widgets del dashboard. Cada uno es un `WidgetFrame` hecho con `piezas.tsx` (`Cifra`, `Lista`, `Tarta`, `Pie`) y `Widgets.module.css`. Los nuevos se registran en `registry.tsx`; su nombre y su descripción van en `widgets` y `widgetsInfo` de i18n.
- `src/lib/finance.ts`: llamadas a la API. `src/hooks/useFinance.ts`: hooks de React Query.
- `src/types/api.ts`: tipos espejo de los DTO del back. Si cambia un DTO, cambia aquí.
- `src/i18n/locales`: textos en `es`, `ca` y `en`. Una clave nueva va en los tres.

## Normas comunes a todos los menús
Lo mismo se hace igual en todas las secciones. Hay pantallas anteriores a estas normas: no copies su patrón, y no las adaptes de paso si no se ha pedido.

### Cada menú, lo suyo
- Cada menú enseña solo lo que le toca y enlaza al resto ya filtrado. En Movimientos solo hay movimientos: los saldos están en Cuentas.
- «+ Movimiento» está siempre a la vista, en escritorio y en móvil.

### Línea de arriba y ancho
- Cada sección tiene una sola línea arriba: título, pestañas y, a la derecha, sus botones. Sin subtítulo. La pinta `AppShell`; la página pone lo suyo con `Cabecera`, de `components/layout`, nunca en una fila propia debajo.
- El contenido ocupa todo el ancho de la ventana. El margen (`--margen`) y el alto de esa línea (`--alto-cabecera`) están en `styles/tokens.css`: nada de `max-width` ni márgenes propios por página.
- Entre bloques, 14 px.

### Scroll
- En escritorio la página no baja: queda fijo lo de arriba y solo se mueve la lista o el contenido. Clases `pantalla-fija`, `pantalla-cuerpo` y `pantalla-scroll` de `styles/global.css`.
- Nada de scroll infinito: las listas largas van por páginas (50; 25 en móvil).
- En móvil o en ventanas muy bajas baja la página entera; esas clases ya lo hacen.

### Pestañas, desplegables y filtros
- Pestañas solo para las partes de un menú (Recurrentes, Suscripciones, Deudas, Calendario). Siempre se abre la primera.
- Elegir qué gráfico se ve, su tipo, el periodo, la agrupación o la unidad (euros o porcentaje) va en desplegables compactos, en la barra del bloque. No en pestañas ni en filas de botones.
- Ese desplegable es `Menu`, de `components/inversiones/Desplegable.tsx`.
- Los filtros ocupan poco: buscador, fechas y un botón «Filtros» que lo agrupa todo. Los activos se ven debajo y se quitan de uno en uno o todos a la vez. Referencia: `pages/Movimientos.tsx`.
- El filtro que se enlaza desde otra pantalla va en la dirección (`/movimientos?cuenta=1,2&categoria=3`, `/movimientos?tipo=GASTO&desde=2026-12-01&hasta=2026-12-31`). También el elemento que se abre (`/recurrentes?pago=7`).

### Ver y editar
- Pulsar un elemento de una lista o tabla abre su detalle en `PanelLateral`, con la lista a la vista. No en una ventana.
- Si el elemento tiene página propia (una cuenta, una categoría), se abre esa página. Excepción: las huchas en Cuentas abren su panel, con un enlace a la página.
- En las tablas de movimientos, los campos se editan en la propia fila, y cada fila tiene su papelera.
- Las ventanas (`Modal`) son para dar de alta, para confirmar y para ver un conjunto, como los pagos de un mes. No se despliega contenido en medio de la página.
- Inversiones es la excepción: también el alta, comprar y vender van en el panel lateral.
- Borrar pide confirmación con `useConfirm`. Salir con cambios sin guardar, también.

### Tablas y tarjetas de resumen
- Pocos controles y pocas variantes: una sola tabla, con agrupar y periodo si hacen falta.
- Las tarjetas de arriba son `StatGrid` y `StatCard`, con el mismo aspecto en todas las secciones.

### Gráficos
- Todos comparten estilo: colores, ejes, rejilla y tooltip salen de `lib/chartSetup.ts`. Nada de opciones propias en cada página.
- Evolución en el tiempo: línea con `components/patrimonio/GraficoEvolucion.tsx`, sin versión en barras. Si cambia la unidad, el gráfico es el mismo y solo cambian los valores y el eje.
- Reparto: solo tarta, con la lista de partes al lado (peso y valor).
- Barras solo para comparar cantidades entre meses o elementos, como el flujo de caja o la plusvalía.
- Una misma cosa lleva siempre el mismo color. Verde y rojo (`--up` y `--down`) son para ganar y perder, o para ingreso y gasto. Las cifras tienen su propia regla, aquí debajo.

### Colores de las cifras
Decidido por el usuario: al rediseñar una pantalla, sus cifras conservan el color. El color sale siempre de `colorCifra(tipo, valor)` (`lib/cifras.ts`), nunca de un `var(--up)` ni de una clase propia.

| Tipo | Para qué | Color |
|---|---|---|
| `signo` | Patrimonio, totales del Resumen, diferencia, ahorro, plusvalía, rendimiento | Verde en positivo, rojo en negativo |
| `ingreso` / `gasto` | Totales de lo que entra y de lo que sale | Verde / rojo |
| `deuda` / `pagado` | Lo que queda por pagar / lo ya pagado de una deuda | Rojo / verde |
| `subida` | Cuánto ha cambiado un gasto, un precio o una deuda | Rojo si sube, verde si baja |
| `saldo` | Lo que hay en cada cuenta, grupo o hucha | Rojo solo si es negativo |
| `prevision` | Gasto que se espera | Amarillo |

- Un 0 va sin color, también en las deudas. Lo demás (cuotas, importes informativos, «Me deben») va sin color.
- `lib/cifras.test.ts` guarda qué cifras con color tiene cada fichero y falla si alguna se pierde. Si falla, recupera el color; la lista solo se cambia si la pantalla es nueva o el usuario lo ha pedido.

### Datos que faltan
- Lo que no se sabe es «—» o un hueco, nunca 0. No se enseña como exacto algo estimado.
- Importes con `formatEur`, porcentajes con `formatPct`: así funcionan la moneda y «ocultar importes».
- Sin datos: `EmptyState` con el botón para empezar. Cargando: `Skeleton`.

## Formularios
Referencia: `src/components/recurrentes/FormularioPago.tsx`.
- Estado: `formOpen` y `editId` (`null` = alta).
- En ventana: `Modal` con `<form id={FORM_ID}>` en el cuerpo y Cancelar + Guardar en el footer; Guardar se enlaza con `form={FORM_ID}`. `PanelLateral` tiene las mismas props.
- Botón "+ Añadir X" en la línea de arriba; si es de un solo bloque de la página, a la derecha del título del bloque.
- Importes con `MoneyInput`, desplegables con `Select`.
- Avisos con `notifyOk` y `notifyError`.

## Reglas
- El front no decide reglas de negocio. Activar o dar de baja un recurrente se hace con el `Toggle` y lo resuelve el back; el formulario solo edita datos.
- En Cuentas se ve todo (corrientes, inversiones y deudas) y se cambia nombre, grupo y si cuenta en el patrimonio. Las posiciones se gestionan en Inversiones y los datos de una deuda, en Deudas.
- Inversiones se abre desde fuera con `/inversiones?cuenta=ID` o `?posicion=ID`.
- El valor de una posición con cantidad lo calcula el back (cantidad × precio). Mientras el precio no sea automático se puede escribir lo que vale («Cambiar valor actual»): lo que se guarda es el precio, valor ÷ cantidad.
- Una hucha está en una sola cuenta corriente y no cambia su saldo: es una parte de él. Lo libre y lo que hay en cada una lo calcula el back. `vistaPrevia`, en `components/huchas/comun.ts`, repite su cuenta solo para el alta.
- La ficha de una cuenta enseña todos sus movimientos con la misma lista que Movimientos (`<Movimientos ficha={…}>`): lo que se cambie en una sale en la otra. Ahí no hay columna Cuenta, el detalle va en el hueco del panel de la ficha y lo que va a las huchas sale en gris, solo sin filtros.
- Deudas tiene dos pestañas con dirección propia: Debo (`/deudas`, `?deuda=` abre una) y Me deben (`/deudas/me-deben`, `?prestamo=` abre uno).
- La pestaña Deudas de Recurrentes solo resume las cuotas (`lib/cuotas.ts`) y enlaza a Deudas: allí no se edita ni se paga nada.
- Para sumar gastos o ingresos de movimientos se usa `magnitud` (`lib/gastos`) o `propio`, nunca `importe`: una parte puede ser de otros o dinero que vuelve. Los saldos sí usan `importe`. Cómo sale en la lista lo dice `enPrestamos` (`movimientos/comun`).
- Lo que le deben al usuario no suma en el patrimonio hasta que vuelve.
- En Trofeos el back decide qué se ha conseguido, desde cuándo y qué está en riesgo o en pausa; el front pone los textos (`trofeos` de i18n) y los dibujos. Una pista o un escalón nuevo necesita su texto en los tres idiomas.
- El aviso de un trofeo o rango (`AvisosPendientes`) es una sola ventana por vez y espera a que no haya nada a medias: ni otra ventana, ni un formulario en el panel, ni un campo con el foco. De una bajada no se avisa. «Ver aviso» solo sale en local y en UAT (`lib/entorno.ts`).
- En Huchas solo se ahorra. Lo que se debe está en Deudas: `/huchas/deudas` lleva allí.
- Las huchas se gestionan en Huchas (`/huchas`, ficha en `/huchas/ID`, alta desde una cuenta con `/huchas?nueva=ID`). En Cuentas y en la ficha de la cuenta, pulsar una abre su `PanelHucha` (meter, sacar, editar), sin salir de la página.
- El dinero que va a una hucha no es un movimiento: no sale en Movimientos, solo en gris en la ficha de su cuenta. Un gasto pagado con una hucha sí, con «con {hucha}».
- Al importar un CSV, las huchas y las transferencias entre cuentas salen elegidas solas si el texto lo deja claro (`lib/reconocerTraspasos.ts`). Ante la duda se ofrecen en la columna Info. Se pueden subir varios archivos a la vez (`/importar`, `lib/importacion.ts`): las transferencias entre ellos salen una sola vez, aparte, y las confirma el usuario; mandan sobre lo recordado. Si la otra mitad ya estaba apuntada en otra cuenta, lo dice el backend y también se confirma. Las huchas que faltan se crean en la propia importación, nunca antes: o entra todo o no entra nada. Solo se recuerdan cuentas de transferencias, y solo si él marca «Recordar». Una retirada de hucha sin nombre («Retirada del Pocket») nunca es un gasto: la hucha la elige él. Las categorías se ponen siempre a mano, de una en una o a varias marcadas.
- Una línea «Al Pocket EUR X…» es siempre de una hucha: nunca un gasto ni un ingreso. Si entra o sale lo dice el texto, no el signo: el banco puede traer la mitad de la hucha, la de la cuenta o las dos.
- El sitio y el tamaño de los widgets los guarda cada usuario en el back con el `id` del registro: no cambies un `id` ni muevas lo que ya tenga puesto. Lo que no cabe en un widget se ve desplazando su lista; en el móvil, con «Ver N más». Un widget nuevo empieza oculto; se añade en «Personalizar».
- Un recurrente solo sale como pagado si está enlazado con su movimiento. Lo pasado sin enlazar es «Sin enlazar», nunca impagado. El enlace lo hace o lo confirma siempre el usuario.
- El token va en una cookie httpOnly: no lo guardes en `localStorage`.
- No edites `dist/` ni los `vite.config.ts.timestamp-*.mjs`: se generan solos.

## Documentación
- La lista de pendientes no está en el repo: es `D:\01_Proyectos\YouFinance\MEJORAS.md`, en local. Contrástala con el código.
