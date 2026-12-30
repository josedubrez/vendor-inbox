ALTER TABLE vendor_document
    ADD COLUMN content_format VARCHAR(10) NOT NULL DEFAULT 'TEXT',
    ADD COLUMN metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
