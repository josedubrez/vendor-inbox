package com.vendorinbox.api;

import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Models.ProcessingResult;
import com.vendorinbox.extraction.FormatDetector;
import com.vendorinbox.graph.DocumentGraph;
import com.vendorinbox.persistence.DocumentRepository;
import com.vendorinbox.persistence.IdempotencyKey;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

@Service
public class VendorDocumentService {

    public record Submission(UUID id, boolean duplicate, ContentFormat format,
                             DocumentRepository.StoredDocument stored, ProcessingResult result) {}

    private final DocumentRepository repository;
    private final DocumentGraph graph;
    private final JsonMapper json;

    public VendorDocumentService(DocumentRepository repository, DocumentGraph graph, JsonMapper json) {
        this.repository = repository;
        this.graph = graph;
        this.json = json;
    }

    /**
     * Persist first (idempotently), then run the graph only for documents never seen before.
     * A null format means "detect it"; metadata is whatever extra fields the vendor sent next to the document.
     */
    public Submission submit(String vendorId, String docType, String documentNumber, String content,
                             ContentFormat declaredFormat, Map<String, Object> metadata) {
        ContentFormat format = declaredFormat != null ? declaredFormat : FormatDetector.detect(content);
        Map<String, String> flatMetadata = flatten(metadata);
        String key = IdempotencyKey.of(vendorId, docType, documentNumber, content);
        var inserted = repository.insertReceived(key, vendorId, content, format, flatMetadata);
        if (inserted.isEmpty()) {
            var existing = repository.findByKey(key).orElseThrow();
            return new Submission(existing.id(), true, format, existing, null);
        }
        UUID id = inserted.get();
        ProcessingResult result = graph.run(content, format, flatMetadata);
        repository.saveResult(id, result);
        return new Submission(id, false, format, repository.findById(id).orElseThrow(), result);
    }

    /** Nested values are kept as compact JSON so no vendor field is lost. */
    private Map<String, String> flatten(Map<String, Object> metadata) {
        Map<String, String> flat = new LinkedHashMap<>();
        if (metadata != null) {
            metadata.forEach((k, v) -> {
                if (k != null && !k.isBlank() && v != null) {
                    flat.put(k.trim(), v instanceof String s ? s : json.writeValueAsString(v));
                }
            });
        }
        return flat;
    }
}
