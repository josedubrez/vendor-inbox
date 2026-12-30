package com.vendorinbox.priority;

import com.vendorinbox.domain.Enums.Priority;
import com.vendorinbox.domain.Models.ExtractedFields;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** P0 (most urgent) to P3. Highest applicable rule wins; the reason lists every trigger. */
@Component
public class PriorityPolicy {

    static final BigDecimal HIGH_AMOUNT = new BigDecimal("1000000");

    public record Decision(Priority priority, String reason) {}

    private final Clock clock;

    public PriorityPolicy(Clock clock) {
        this.clock = clock;
    }

    public Decision decide(ExtractedFields fields, List<String> missingFields, List<String> warnings) {
        Priority result = Priority.P3;
        List<String> reasons = new ArrayList<>();

        if (fields != null && fields.dueDate() != null) {
            long days = ChronoUnit.DAYS.between(LocalDate.now(clock), fields.dueDate());
            if (days <= 2) {
                result = Priority.P0;
                reasons.add(days < 0 ? "Overdue by " + (-days) + " day(s)" : "Due in " + days + " day(s)");
            } else if (days <= 7) {
                result = min(result, Priority.P1);
                reasons.add("Due in " + days + " days");
            }
        }
        if (fields != null && fields.total() != null && fields.total().compareTo(HIGH_AMOUNT) >= 0) {
            result = min(result, Priority.P1);
            reasons.add("High amount (" + fields.total() + ")");
        }
        if (!missingFields.isEmpty() || !warnings.isEmpty()) {
            result = min(result, Priority.P2);
            reasons.add("Validation issues: " + missingFields.size() + " missing field(s), " + warnings.size() + " warning(s)");
        }
        return new Decision(result, reasons.isEmpty() ? "No urgency or validation issues" : String.join("; ", reasons));
    }

    private static Priority min(Priority a, Priority b) {
        return a.ordinal() <= b.ordinal() ? a : b;
    }
}
