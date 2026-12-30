# Vendor Inbox

Triage of vendor commercial documents (invoices, purchase orders, delivery notes, credit notes, quotations).
Phase 1 stores, classifies, extracts, prioritizes and suggests actions. It does **not** sync to any ERP (Phase 2).

## Modules

| Module | What it is | Port |
|---|---|---|
| `vendor-inbox-mcp-server` | Read-only domain MCP server (`getDocumentCatalog`, `getAreaPolicies`, `listAvailableDocActions`) | 8081 |
| `vendor-inbox-orchestrator` | Spring Boot API + LangGraph4j graph + Spring AI (MCP client, ChatClient) + PostgreSQL | 8080 |
| `vendor-inbox-frontend` | Angular + Tailwind UI: submit, list and inspect documents | 4200 |

Stack: Java 26, Spring Boot 4.2, Spring AI 2.1, LangGraph4j 1.9, PostgreSQL 17, Angular 22, Tailwind 4.

## Diagrams

Made with [archify](https://github.com/tt-a1i/archify). Open the HTML files in a browser.

- [Architecture](docs/diagrams/architecture.html)
- [Processing flow](docs/diagrams/workflow.html)
- [Submit sequence](docs/diagrams/sequence.html)

The sources are in `docs/diagrams/src/*.json`.

## Run it

1. `docker compose up -d` (PostgreSQL)
2. `mvn -DskipTests package`
3. `java -jar vendor-inbox-mcp-server/target/vendor-inbox-mcp-server-0.1.0-SNAPSHOT.jar`
4. `OPENROUTER_API_KEY=... java -jar vendor-inbox-orchestrator/target/vendor-inbox-orchestrator-0.1.0-SNAPSHOT.jar`
   (optional `OPENROUTER_MODEL`, default `openrouter/free`; `MCP_SERVER_URL`, default `http://localhost:8081`)
5. `cd vendor-inbox-frontend && npm install && npm start` and open http://localhost:4200

Without an API key the LLM extraction fails and the document is saved as `NEEDS_REVIEW` with the error.

## API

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
