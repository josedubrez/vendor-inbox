# Vendor Inbox

Triage of vendor commercial documents (invoices, purchase orders, delivery notes, credit notes, quotations).
Phase 1 stores, classifies, extracts, prioritizes and suggests actions. It does **not** sync to any ERP (Phase 2).

## Modules

| Module | What it is | Port |
|---|---|---|
| `vendor-inbox-mcp-server` | Read-only domain MCP server (`getDocumentCatalog`, `getAreaPolicies`, `listAvailableDocActions`) | 8081 |
| `vendor-inbox-orchestrator` | Spring Boot API + LangGraph4j graph + Spring AI (MCP client, ChatClient) + PostgreSQL | 8080 |
| `vendor-inbox-frontend` | Angular + Angular Material + Tailwind UI: sign in, submit, list and inspect documents | 4200 |

Stack: Java 26, Spring Boot 4.2 + Spring Security, Spring AI 2.1, LangGraph4j 1.9, PostgreSQL 17 + Flyway, Angular 22 + Material 22, Tailwind 4.

## Screenshots

Demo accounts are seeded by Flyway (see Authentication below). The UI follows the design decisions of the Grafo project (IBM Plex, paper and Dracula themes, Material over CSS variables).

| | |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) | ![Inbox, dark theme](docs/screenshots/02-inbox.png) |
| ![Document detail](docs/screenshots/03-detail.png) | ![New document dialog](docs/screenshots/04-submit-dialog.png) |
| ![Read-only role](docs/screenshots/05-inbox-viewer.png) | ![Inbox, light theme](docs/screenshots/06-inbox-light.png) |

## Diagrams

Made with [archify](https://github.com/tt-a1i/archify). Open the HTML files in a browser.

- [Architecture](docs/diagrams/architecture.html)
- [Processing flow](docs/diagrams/workflow.html)
- [Submit sequence](docs/diagrams/sequence.html)
- [Sign-in sequence](docs/diagrams/login-sequence.html)

The sources are in `docs/diagrams/src/*.json`.

## Backlog

Pending work against `requerimiento.md` and known follow-ups: [docs/BACKLOG.md](docs/BACKLOG.md).

## Run it

1. `docker compose up -d` (PostgreSQL)
2. `mvn -DskipTests package`
3. `java -jar vendor-inbox-mcp-server/target/vendor-inbox-mcp-server-0.1.0-SNAPSHOT.jar`
4. `JWT_SECRET=<at least 32 characters> OPENROUTER_API_KEY=... java -jar vendor-inbox-orchestrator/target/vendor-inbox-orchestrator-0.1.0-SNAPSHOT.jar`
   (optional `OPENROUTER_MODEL`, default `openrouter/free`; `MCP_SERVER_URL`, default `http://localhost:8081`)
5. `cd vendor-inbox-frontend && npm install && npm start` and open http://localhost:4200

Without an API key the LLM extraction fails and the document is saved as `NEEDS_REVIEW` with the error.

## API

All `/api` endpoints except login require authentication (JSON `401`/`403` bodies `{status, error, message}`).

### Authentication

- `POST /api/auth/login` body `{email, password}`. `200` returns `{tokenType: "Bearer", accessToken, expiresInSeconds, user: {email, displayName, role}}`
  and sets the `vi_session` cookie (HttpOnly, SameSite=Lax, Path=/; Secure when `app.security.cookie-secure=true`).
  `401` with one generic message on bad credentials, `429` after 5 failures per IP and email in 1 minute (5 minutes lockout).
- `GET /api/auth/me` returns the current user, `401` if not authenticated.
- `POST /api/auth/logout` returns `204` and clears the cookie.
- The JWT (HS256) is accepted from `Authorization: Bearer` first, then from the `vi_session` cookie. Cookie-authenticated
  `POST`, `PUT`, `PATCH` and `DELETE` requests must send `X-Vendor-Inbox-Csrf: 1` (Bearer requests and login are exempt).
- Roles: `ADMIN` (everything), `ANALYST` (submit and read), `VIEWER` (read only).
- `JWT_SECRET` (at least 32 bytes) is required: the application does not start without it.
- Flyway: `db/migration` holds the schema (users table in V3); `db/seed` holds demo users (V4) and sample documents (V5) and is
  enabled by default through `spring.flyway.locations`. Drop `classpath:db/seed` in production.

Demo users (password `VendorInbox#2026`): `admin@vendorinbox.local` (ADMIN), `analyst@vendorinbox.local` (ANALYST),
`viewer@vendorinbox.local` (VIEWER). The login screen lists them only in development builds of the frontend.

Known limits of the current design:

- Every token is checked against the users table, so a disabled user or a role change takes effect immediately. Logout
  only clears the cookie: a token already copied elsewhere stays valid until it expires (1 hour).
- The login lockout is keyed on the remote address and the email. Behind a reverse proxy every client shares one address,
  so forwarded headers must be configured before exposing the service.
- The lockout state is in memory: it is per instance and is cleared by a restart.

### Documents

- `POST /api/vendor-documents` body `{vendorId, content, format?, metadata?, docType?, documentNumber?}`.
  - `content` is the vendor payload: a string (plain text, JSON, XML or CSV) **or** directly a JSON object/array.
  - `format` is `AUTO` (default, detected), `TEXT`, `JSON`, `XML` or `CSV`. A JSON object in `content` is `JSON`.
  - `metadata` is any extra vendor fields (`{"cuit": "30-1", "canal": "portal"}`); nested values are kept as JSON text.
    They are stored, sent to the extractor as context and returned by `GET /{id}`.
  - Fields the extractor finds that are not part of the known ones (tax id, related purchase order, terms...) are kept in
    `result.extractedFields.additionalFields`, so nothing the vendor sends is lost.
  - `docType` and `documentNumber` are optional hints used only for the idempotency key.
  - `201` for a new document, `200` with `duplicate: true` when the key already exists, `400` if `vendorId` or `content`
    is blank or `format` is not valid.
  - Idempotency key: `sha256(vendorId|docType|documentNumber)` when both hints are sent, otherwise `sha256(vendorId|content)`.
- `GET /api/vendor-documents` latest 100 documents.
- `GET /api/vendor-documents/{id}` full stored result with `format` and `metadata`, `404` if unknown.

`processingStatus` (`RECEIVED`, `CLASSIFIED`, `NEEDS_REVIEW`) is separate from `syncStatus` (`NOT_SYNCED`, `PENDING_SYNC`).
`PENDING_SYNC` only marks a clean document as eligible; nothing is synced in Phase 1.

## Tests

- `mvn test` (needs Docker for Testcontainers)
- `cd vendor-inbox-frontend && npx ng test --watch=false`
- Optional live MCP check: `MCP_SERVER_URL=http://localhost:8081 mvn test -pl vendor-inbox-orchestrator -Dtest=McpDomainCatalogIT`
