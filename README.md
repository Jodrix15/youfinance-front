# YouFinance · Frontend

[![Tests](https://github.com/Jodrix15/youFinance-front/actions/workflows/tests.yml/badge.svg)](https://github.com/Jodrix15/youFinance-front/actions/workflows/tests.yml)
![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![React Query](https://img.shields.io/badge/React_Query-FF4154?style=flat-square&logo=reactquery&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-FF6384?style=flat-square&logo=chartdotjs&logoColor=white)

Frontend en **React + TypeScript + Vite** de YouFinance, una aplicación de finanzas personales.
Dashboard con widgets que se mueven, redimensionan, ocultan y añaden; la disposición se guarda en la
cuenta de cada usuario.

> [!NOTE]
> El backend está en **[youfinance-back](https://github.com/Jodrix15/youfinance-back)**.

## Requisitos

- **Node.js 22.13+** y npm. Comprueba con `node -v`.
- El **backend Spring** (`youFinance-back`) corriendo en `http://localhost:8080`, con MySQL activo.

## Arrancar en desarrollo

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. Usa `localhost` y no `127.0.0.1`: es el origen que admite el backend.
Las variables opcionales están explicadas en `.env.example`; ponlas en `.env.local`, que git ignora.

## Scripts

- `npm run dev`: servidor de desarrollo con recarga en caliente.
- `npm run build`: comprobación de tipos (`tsc`) y build de producción en `dist/`.
- `npm run preview`: sirve el build de producción.
- `npm test`: tests con Vitest y Testing Library. `npm run test:watch` los repite al guardar.
- `npm run lint`: ESLint.

## Sesión y peticiones

- La sesión es un JWT en una **cookie httpOnly**: el JavaScript no puede leerlo y no se guarda en
  `localStorage`. Ahí solo se cachean datos no sensibles del perfil, para pintar la interfaz al instante.
- Las peticiones que cambian datos llevan la cabecera `X-XSRF-TOKEN`, leída de la cookie `XSRF-TOKEN`
  (`src/lib/api.ts`).
- Cualquier usuario autenticado puede usar la app; solo Incidencias exige `ROLE_ADMIN`.
- En desarrollo, Vite redirige `/api` al backend (`vite.config.ts`). Publicado en otro dominio, define
  `VITE_API_BASE_URL` y añade ese dominio a los orígenes permitidos del backend.

## Estructura

```
src/
  main.tsx            Punto de entrada (caché, tema, sesión, router)
  App.tsx             Rutas, cada página cargada bajo demanda
  pages/              Una página por sección
  components/
    layout/           Estructura común, barra superior y menú
    ui/               Piezas compartidas: Modal, Select, MoneyInput, Tabs, StatCard...
    widgets/          Widgets del dashboard y su registro (registry.tsx)
    cuentas/ deudas/ inversiones/ ajustes/
  hooks/useFinance.ts Consultas y mutaciones (React Query), con lo que invalida cada una
  lib/                API, formato, fechas, cálculos y exportación a CSV
  i18n/locales/       Textos en es, ca y en: una clave nueva va en los tres
  types/api.ts        Tipos espejo de los DTO del backend
  test/               Configuración y ayudas de los tests
```

## Añadir un widget

1. Crea el componente en `src/components/widgets/`.
2. Regístralo en `WIDGETS`, dentro de `registry.tsx`, con su tamaño por defecto.
3. Añade su título a `widgets` en los tres idiomas.

Aparece solo en el menú **"+ Añadir widget"** del dashboard.

## Tests

Los ficheros `*.test.ts(x)` van junto a lo que prueban. Comprueban cálculos y comportamiento (entrar,
añadir y editar un movimiento, pagar una deuda), no el aspecto, para que un cambio de diseño no los
rompa sin motivo.

## Entornos

| Rama | Entorno | Dónde |
|---|---|---|
| `develop` | Pruebas (UAT) | Vercel, vista previa |
| `main` | Producción | [you-finance.vercel.app](https://you-finance.vercel.app) |

`vercel.json` envía `/api` al backend de cada entorno y pone las cabeceras de seguridad.

---

🤖 Desarrollado con ayuda de [Claude](https://claude.ai) como asistente de programación.
