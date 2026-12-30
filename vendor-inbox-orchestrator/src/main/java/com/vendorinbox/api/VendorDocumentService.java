package com.vendorinbox.api;

import com.vendorinbox.domain.Models.ProcessingResult;
import com.vendorinbox.graph.DocumentGraph;
import com.vendorinbox.persistence.DocumentRepository;
import com.vendorinbox.persistence.IdempotencyKey;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class VendorDocumentService {

    public record Submission(UUID id, boolean duplicate, DocumentRepository.StoredDocument stored,
                             ProcessingResult result) {}

    private final DocumentRepository repository;
    private final DocumentGraph graph;

    public VendorDocumentService(DocumentRepository repository, DocumentGraph graph) {
        this.repository = repository;
        this.graph = graph;
    }

    /** Persist first (idempotently), then run the graph only for documents never seen before. */
    public Submission submit(String vendorId, String docType, String documentNumber, String content) {
        String key = IdempotencyKey.of(vendorId, docType, documentNumber, content);
        var inserted = repository.insertReceived(key, vendorId, content);
        if (inserted.isEmpty()) {
            var existing = repository.findByKey(key).orElseThrow();
            return new Submission(existing.id(), true, existing, null);
        }
        UUID id = inserted.get();
        ProcessingResult result = graph.run(content);
        repository.saveResult(id, result);
        return new Submission(id, false, repository.findById(id).orElseThrow(), result);
    }
}
