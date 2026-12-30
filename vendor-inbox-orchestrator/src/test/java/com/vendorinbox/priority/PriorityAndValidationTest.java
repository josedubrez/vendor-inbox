package com.vendorinbox.priority;

import static org.assertj.core.api.Assertions.assertThat;

import com.vendorinbox.domain.Enums.Priority;
import com.vendorinbox.domain.Models.ExtractedFields;
import com.vendorinbox.extraction.DocumentValidator;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class PriorityAndValidationTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 1, 10);
    private final PriorityPolicy policy =
            new PriorityPolicy(Clock.fixed(TODAY.atStartOfDay().toInstant(ZoneOffset.UTC), ZoneOffset.UTC));
    private final DocumentValidator validator = new DocumentValidator();

    private static ExtractedFields invoice(LocalDate due, String total) {
        return new ExtractedFields("ACME", "A-1", TODAY.minusDays(5), due, null, null,
                total == null ? null : new BigDecimal(total), "ARS", null);
    }

    @Test
    void overdueIsP0() {
        var d = policy.decide(invoice(TODAY.minusDays(3), "100"), List.of(), List.of());
        assertThat(d.priority()).isEqualTo(Priority.P0);
        assertThat(d.reason()).contains("Overdue by 3");
    }

    @Test
    void dueWithinTwoDaysIsP0AndWithinAWeekIsP1() {
        assertThat(policy.decide(invoice(TODAY.plusDays(2), "100"), List.of(), List.of()).priority()).isEqualTo(Priority.P0);
        assertThat(policy.decide(invoice(TODAY.plusDays(7), "100"), List.of(), List.of()).priority()).isEqualTo(Priority.P1);
    }

    @Test
    void highAmountIsP1() {
        assertThat(policy.decide(invoice(TODAY.plusDays(30), "1000000"), List.of(), List.of()).priority()).isEqualTo(Priority.P1);
    }

    @Test
    void validationIssuesAreP2AndCleanDocumentIsP3() {
        assertThat(policy.decide(invoice(TODAY.plusDays(30), "100"), List.of("currency"), List.of()).priority()).isEqualTo(Priority.P2);
        var clean = policy.decide(invoice(TODAY.plusDays(30), "100"), List.of(), List.of());
        assertThat(clean.priority()).isEqualTo(Priority.P3);
        assertThat(clean.reason()).isNotBlank();
    }

    @Test
    void reasonListsEveryTrigger() {
        var d = policy.decide(invoice(TODAY.plusDays(1), "2000000"), List.of("currency"), List.of());
        assertThat(d.reason()).contains("Due in 1").contains("High amount").contains("Validation issues");
    }

    @Test
    void missingRequiredFieldsAreReported() {
        var fields = new ExtractedFields("ACME", " ", null, null, null, null, null, "ARS", null);
        var v = validator.validate(fields, List.of("issuerName", "documentNumber", "issueDate", "total"));
        assertThat(v.missingFields()).containsExactly("documentNumber", "issueDate", "total");
    }

    @Test
    void nullExtractionMeansEverythingRequiredIsMissing() {
        assertThat(validator.validate(null, List.of("issuerName", "total")).missingFields())
                .containsExactly("issuerName", "total");
    }

    @Test
    void inconsistentAmountsAndDatesProduceWarnings() {
        var fields = new ExtractedFields("ACME", "A-1", TODAY, TODAY.minusDays(1),
                new BigDecimal("100"), new BigDecimal("21"), new BigDecimal("130"), "ARS", null);
        assertThat(validator.validate(fields, List.of()).warnings())
                .containsExactly("Total does not match subtotal + tax", "Due date is before issue date");
    }
}
