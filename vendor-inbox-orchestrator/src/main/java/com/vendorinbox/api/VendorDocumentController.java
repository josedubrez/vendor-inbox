package com.vendorinbox.api;

import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Models.ProcessingResult;
import com.vendorinbox.persistence.DocumentRepository;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/vendor-documents")
public class VendorDocumentController {

    /**
     * content is the vendor payload: a string (text, JSON, XML or CSV) or directly a JSON object/array.
     * format (TEXT, JSON, XML, CSV or AUTO) is optional and detected when absent. metadata carries any extra
     * vendor fields. docType and documentNumber are optional hints used only to build the idempotency key.
     */
    public record SubmitRequest(String vendorId, String docType, String documentNumber, JsonNode content,
                                String format, Map<String, Object> metadata) {}

    /** result is null for duplicates: the stored outcome is not reprocessed. */
    public record SubmitResponse(UUID id, boolean duplicate, ContentFormat format, String processingStatus,
                                 String syncStatus, ProcessingResult result) {}

    private final VendorDocumentService service;
    private final DocumentRepository repository;
    private final JsonMapper json;

    public VendorDocumentController(VendorDocumentService service, DocumentRepository repository, JsonMapper json) {
        this.service = service;
        this.repository = repository;
        this.json = json;
    }

    /** Most recent first, capped at 100. */
    @GetMapping
    public List<DocumentRepository.Summary> list() {
        return repository.list(100);
    }

    @GetMapping("/{id}")
    public DocumentRepository.Detail get(@PathVariable UUID id) {
        return repository.findDetail(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));
    }

    @PostMapping
    public ResponseEntity<SubmitResponse> submit(@RequestBody SubmitRequest request) {
        JsonNode node = request.content();
        boolean structured = node != null && !node.isNull() && !node.isString();
        String content = node == null || node.isNull() ? null
                : structured ? json.writeValueAsString(node) : node.asString();
        if (isBlank(request.vendorId()) || isBlank(content)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "vendorId and content are required");
        }
        ContentFormat declared = parseFormat(request.format());
        if (declared == null && structured) {
            declared = ContentFormat.JSON;
        }
        var s = service.submit(request.vendorId(), request.docType(), request.documentNumber(), content, declared,
                request.metadata());
        var body = new SubmitResponse(s.id(), s.duplicate(), s.format(), s.stored().processingStatus().name(),
                s.stored().syncStatus().name(), s.result());
        return ResponseEntity.status(s.duplicate() ? HttpStatus.OK : HttpStatus.CREATED).body(body);
    }

    private static ContentFormat parseFormat(String format) {
        if (format == null || format.isBlank() || format.equalsIgnoreCase("AUTO")) {
            return null;
        }
        try {
            return ContentFormat.valueOf(format.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "format must be AUTO, TEXT, JSON, XML or CSV");
        }
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }
}
