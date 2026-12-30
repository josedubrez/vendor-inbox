package com.vendorinbox.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class Models {
    private Models() {}

    public record ExtractedFields(String issuerName, String documentNumber, LocalDate issueDate, LocalDate dueDate,
                                  BigDecimal subtotal, BigDecimal tax, BigDecimal total, String currency,
                                  Map<String, String> additionalFields)
            implements java.io.Serializable {}

    public record SuggestedAction(String code, String label, boolean requiresApproval, List<String> missingParams)
            implements java.io.Serializable {}

    /** Result of the whole pipeline, persisted as one unit. */
    public record ProcessingResult(Enums.DocType docType, Enums.Area area, ExtractedFields extractedFields,
                                   List<String> missingFields, List<String> validationWarnings,
                                   Enums.Priority priority, String priorityReason,
                                   List<SuggestedAction> suggestedActions,
                                   Enums.ProcessingStatus processingStatus, Enums.SyncStatus syncStatus,
                                   String error) {}
}
