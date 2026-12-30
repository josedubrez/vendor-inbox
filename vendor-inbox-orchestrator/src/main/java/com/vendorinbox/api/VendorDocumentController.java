package com.vendorinbox.api;

import com.vendorinbox.domain.Models.ProcessingResult;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/vendor-documents")
public class VendorDocumentController {

    /** docType and documentNumber are optional hints used only to build the idempotency key. */
    public record SubmitRequest(String vendorId, String docType, String documentNumber, String content) {}

    /** result is null for duplicates: the stored outcome is not reprocessed. */
    public record SubmitResponse(UUID id, boolean duplicate, String processingStatus, String syncStatus,
                                 ProcessingResult result) {}

    private final VendorDocumentService service;

    public VendorDocumentController(VendorDocumentService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<SubmitResponse> submit(@RequestBody SubmitRequest request) {
        if (isBlank(request.vendorId()) || isBlank(request.content())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "vendorId and content are required");
        }
        var s = service.submit(request.vendorId(), request.docType(), request.documentNumber(), request.content());
        var body = new SubmitResponse(s.id(), s.duplicate(), s.stored().processingStatus().name(),
                s.stored().syncStatus().name(), s.result());
        return ResponseEntity.status(s.duplicate() ? HttpStatus.OK : HttpStatus.CREATED).body(body);
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }
}
