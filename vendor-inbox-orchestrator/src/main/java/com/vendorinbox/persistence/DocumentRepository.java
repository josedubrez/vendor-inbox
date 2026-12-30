package com.vendorinbox.persistence;

import com.vendorinbox.domain.Enums.ProcessingStatus;
import com.vendorinbox.domain.Enums.SyncStatus;
import com.vendorinbox.domain.Models.ProcessingResult;
import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Enums.Priority;
import com.vendorinbox.domain.Models.ExtractedFields;
import com.vendorinbox.domain.Models.SuggestedAction;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import tools.jackson.core.type.TypeReference;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

@Repository
public class DocumentRepository {

    public record StoredDocument(UUID id, String vendorId, String content, ProcessingStatus processingStatus,
                                 SyncStatus syncStatus, String docType, String area, String priority) {}

    public record Summary(UUID id, String vendorId, String documentNumber, String docType, String area,
                          String priority, String processingStatus, String syncStatus, OffsetDateTime createdAt) {}

    public record Detail(UUID id, String vendorId, String content, ContentFormat format, Map<String, String> metadata,
                         OffsetDateTime createdAt, ProcessingResult result) {}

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
    public Optional<UUID> insertReceived(String key, String vendorId, String content, ContentFormat format,
                                         Map<String, String> metadata) {
        UUID id = UUID.randomUUID();
        return jdbc.sql("""
                INSERT INTO vendor_document (id, idempotency_key, vendor_id, content, content_format, metadata,
                                             processing_status, sync_status)
                VALUES (:id, :key, :vendor, :content, :format, CAST(:metadata AS jsonb), 'RECEIVED', 'NOT_SYNCED')
                ON CONFLICT (idempotency_key) DO NOTHING
                RETURNING id""")
                .param("id", id).param("key", key).param("vendor", vendorId).param("content", content)
                .param("format", format.name()).param("metadata", json.writeValueAsString(metadata))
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

    public List<Summary> list(int limit) {
        return jdbc.sql("""
                SELECT id, vendor_id, extracted_fields ->> 'documentNumber' AS document_number, doc_type, area,
                       priority, processing_status, sync_status, created_at
                FROM vendor_document ORDER BY created_at DESC LIMIT :limit""")
                .param("limit", limit)
                .query((rs, n) -> new Summary(rs.getObject("id", UUID.class), rs.getString("vendor_id"),
                        rs.getString("document_number"), rs.getString("doc_type"), rs.getString("area"),
                        rs.getString("priority"), rs.getString("processing_status"), rs.getString("sync_status"),
                        rs.getObject("created_at", OffsetDateTime.class)))
                .list();
    }

    public Optional<Detail> findDetail(UUID id) {
        return jdbc.sql("""
                SELECT id, vendor_id, content, content_format, metadata::text AS metadata, created_at, doc_type, area, extracted_fields::text AS fields,
                       missing_fields::text AS missing, validation_warnings::text AS warnings, priority,
                       priority_reason, suggested_actions::text AS actions, processing_status, sync_status, error
                FROM vendor_document WHERE id = :id""")
                .param("id", id)
                .query((rs, n) -> new Detail(rs.getObject("id", UUID.class), rs.getString("vendor_id"),
                        rs.getString("content"), ContentFormat.valueOf(rs.getString("content_format")),
                        orEmptyMap(read(rs.getString("metadata"), new TypeReference<Map<String, String>>() {})),
                        rs.getObject("created_at", OffsetDateTime.class),
                        new ProcessingResult(
                                parse(rs.getString("doc_type"), DocType::valueOf),
                                parse(rs.getString("area"), Area::valueOf),
                                read(rs.getString("fields"), new TypeReference<ExtractedFields>() {}),
                                orEmpty(read(rs.getString("missing"), new TypeReference<List<String>>() {})),
                                orEmpty(read(rs.getString("warnings"), new TypeReference<List<String>>() {})),
                                parse(rs.getString("priority"), Priority::valueOf),
                                rs.getString("priority_reason"),
                                orEmpty(read(rs.getString("actions"), new TypeReference<List<SuggestedAction>>() {})),
                                ProcessingStatus.valueOf(rs.getString("processing_status")),
                                SyncStatus.valueOf(rs.getString("sync_status")),
                                rs.getString("error"))))
                .optional();
    }

    private static <T> T parse(String value, java.util.function.Function<String, T> fn) {
        return value == null ? null : fn.apply(value);
    }

    private <T> T read(String text, TypeReference<T> type) {
        return text == null ? null : json.readValue(text, type);
    }

    private static Map<String, String> orEmptyMap(Map<String, String> map) {
        return map == null ? Map.of() : map;
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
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
