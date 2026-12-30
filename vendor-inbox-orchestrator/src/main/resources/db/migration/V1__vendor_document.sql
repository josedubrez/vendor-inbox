CREATE TABLE vendor_document (
    id                UUID PRIMARY KEY,
    idempotency_key   VARCHAR(64) NOT NULL UNIQUE,
    vendor_id         VARCHAR(100) NOT NULL,
    content           TEXT NOT NULL,
    doc_type          VARCHAR(40),
    area              VARCHAR(40),
    extracted_fields  JSONB,
    missing_fields    JSONB,
    validation_warnings JSONB,
    priority          VARCHAR(2),
    priority_reason   TEXT,
    suggested_actions JSONB,
    processing_status VARCHAR(20) NOT NULL,
    sync_status       VARCHAR(20) NOT NULL,
    error             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
