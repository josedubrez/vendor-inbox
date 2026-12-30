package com.vendorinbox.extraction;

import com.vendorinbox.domain.Models.ExtractedFields;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** Deterministic checks over extracted fields; the LLM never decides what is missing. */
@Component
public class DocumentValidator {

    public record Validation(List<String> missingFields, List<String> warnings) {}

    public Validation validate(ExtractedFields fields, List<String> requiredFields) {
        List<String> missing = new ArrayList<>();
        List<String> warnings = new ArrayList<>();
        for (String name : requiredFields) {
            if (isBlank(valueOf(fields, name))) {
                missing.add(name);
            }
        }
        if (fields != null) {
            if (fields.subtotal() != null && fields.tax() != null && fields.total() != null
                    && fields.subtotal().add(fields.tax()).compareTo(fields.total()) != 0) {
                warnings.add("Total does not match subtotal + tax");
            }
            if (fields.issueDate() != null && fields.dueDate() != null && fields.dueDate().isBefore(fields.issueDate())) {
                warnings.add("Due date is before issue date");
            }
            if (fields.total() != null && fields.total().compareTo(BigDecimal.ZERO) < 0) {
                warnings.add("Total is negative");
            }
        }
        return new Validation(List.copyOf(missing), List.copyOf(warnings));
    }

    private static Object valueOf(ExtractedFields f, String name) {
        if (f == null) {
            return null;
        }
        return switch (name) {
            case "issuerName" -> f.issuerName();
            case "documentNumber" -> f.documentNumber();
            case "issueDate" -> f.issueDate();
            case "dueDate" -> f.dueDate();
            case "subtotal" -> f.subtotal();
            case "tax" -> f.tax();
            case "total" -> f.total();
            case "currency" -> f.currency();
            default -> null;
        };
    }

    private static boolean isBlank(Object v) {
        return v == null || (v instanceof String s && s.isBlank());
    }
}
