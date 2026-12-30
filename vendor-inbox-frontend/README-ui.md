# Vendor Inbox UI

Interface decisions, taken from the sibling Grafo project and adapted to Angular 22 and Angular Material 22.

## Stack

- Angular Material 22 themed with `mat.theme()` (M3 palettes from Grafo: primary 2B4CA0, secondary 5F6B8A, tertiary 8A5A00, neutral 6E6B64), density -1.
- Tailwind 4 for layout only: preflight is off (only `theme.css` and `utilities.css` are imported in `src/styles.css`).
- Fonts through `@fontsource`: IBM Plex Sans (text), IBM Plex Mono (code), Bitcount Single (wordmark). Icons: the Material Icons font.

## Tokens and themes

- `src/styles/tokens.css` holds the CSS variables (paper, card, field, ink, rule, brand, verified, pending, stamp, radii, motion).
- Dark is the default (`data-theme="dark"` on `html`). The light theme sits under `:root`.
- The toggle is in the sidebar and is saved in `localStorage` (`vendor-inbox-theme`). A tiny script in `index.html` applies it before the first paint.
- `src/styles/surfaces.css` maps Material system and component tokens to the app tokens.
- Radii: control 6px, card 10px, dialog 16px. Base font size 15px.

## Layout

- Fixed sidebar `w-64` (sticky from `lg`), grouped navigation, active item with soft brand background and a 3px left bar, user block at the bottom (email, role chip, theme toggle, Cerrar sesión).
- Below `lg`: top bar of `h-12` with a drawer.
- Content in `max-w-[1800px]` with `p-4 sm:p-6`.

## Shared pieces (`src/app/shared`)

- `status-badge`: tones success, neutral, warning, danger (priority, processing and sync status).
- `state-message`: empty, error (`role="alert"`) and loading skeleton.
- `data-grid`: `mat-table` with global search, sortable headers, paginator 10/25/50 in Spanish, and separate states for "no data" and "no results".
- `page-header`: title, subtitle and an actions slot.
- `NotificationService` (core): snackbar at the bottom center, 3s success, 5s warning, 6s error.

## Authentication

- Session lives in the HttpOnly cookie `vi_session`. The token is never stored in the browser and `accessToken` in the login response is ignored.
- `authInterceptor` adds `X-Vendor-Inbox-Csrf: 1` to every `/api` request. A 401 outside `/api/auth/` clears the user and goes to `/login?sessionExpired=1`.
- The session is restored at startup (`GET /api/auth/me`) with `provideAppInitializer`.
- `authGuard` protects the app, `loginGuard` sends signed-in users to `/`.
- Role-aware UI: "Nuevo documento" is shown only to ADMIN and ANALYST.

## Rules

- English identifiers, no comments in TypeScript, no long dashes, Spanish copy with voseo, "Sin dato" for missing values.

## Run

```
npm install
npx ng test --watch=false
npx ng build
```

`npm start` serves the app with the `/api` proxy to `http://localhost:8080`.
