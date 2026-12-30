package com.vendorinbox.persistence;

import com.vendorinbox.domain.Enums.ProcessingStatus;
import com.vendorinbox.domain.Enums.SyncStatus;
import com.vendorinbox.domain.Models.ProcessingResult;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

@Repository
public class DocumentRepository {

    public record StoredDocument(UUID id, String vendorId, String content, ProcessingStatus processingStatus,
                                 SyncStatus syncStatus, String docType, String area, String priority) {}

    private static final String SELECT = """
            SELECT id, vendor_id, content, processing_status, sync_status, doc_type, area, priority
            FROM vendor_document WHERE\s""";

    private final JdbcClient jdbc;
    private final JsonMapper json;

    public DocumentRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /** Race-safe insert: empty when the idempotency key already exists. */
    public Optional<UUID> insertReceived(String key, String vendorId, String content) {
        UUID id = UUID.randomUUID();
        return jdbc.sql("""
                INSERT INTO vendor_document (id, idempotency_key, vendor_id, content, processing_status, sync_status)
                VALUES (:id, :key, :vendor, :content, 'RECEIVED', 'NOT_SYNCED')
                ON CONFLICT (idempotency_key) DO NOTHING
                RETURNING id""")
                .param("id", id).param("key", key).param("vendor", vendorId).param("content", content)
                .query(UUID.class).optional();
    }

    public Optional<StoredDocument> findByKey(String key) {
        return find("idempotency_key = :p", key);
    }

    public Optional<StoredDocument> findById(UUID id) {
        return find("id = :p", id);
    }

    private Optional<StoredDocument> find(String where, Object param) {
        return jdbc.sql(SELECT + where)
                .param("p", param)
                .query((rs, n) -> new StoredDocument(rs.getObject("id", UUID.class), rs.getString("vendor_id"),
                        rs.getString("content"), ProcessingStatus.valueOf(rs.getString("processing_status")),
                        SyncStatus.valueOf(rs.getString("sync_status")), rs.getString("doc_type"),
                        rs.getString("area"), rs.getString("priority")))
                .optional();
    }

    public void saveResult(UUID id, ProcessingResult r) {
        jdbc.sql("""
                UPDATE vendor_document SET doc_type = :docType, area = :area,
                    extracted_fields = CAST(:fields AS jsonb), missing_fields = CAST(:missing AS jsonb),
                    validation_warnings = CAST(:warnings AS jsonb), priority = :priority,
                    priority_reason = :reason, suggested_actions = CAST(:actions AS jsonb),
                    processing_status = :ps, sync_status = :ss, error = :error, updated_at = now()
                WHERE id = :id""")
                .param("id", id)
                .param("docType", r.docType() == null ? null : r.docType().name())
                .param("area", r.area() == null ? null : r.area().name())
                .param("fields", json.writeValueAsString(r.extractedFields()))
                .param("missing", json.writeValueAsString(r.missingFields()))
                .param("warnings", json.writeValueAsString(r.validationWarnings()))
                .param("priority", r.priority() == null ? null : r.priority().name())
                .param("reason", r.priorityReason())
                .param("actions", json.writeValueAsString(r.suggestedActions()))
                .param("ps", r.processingStatus().name())
                .param("ss", r.syncStatus().name())
                .param("error", r.error())
                .update();
    }
}
