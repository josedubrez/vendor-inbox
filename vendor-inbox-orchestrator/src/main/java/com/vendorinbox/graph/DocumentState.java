package com.vendorinbox.graph;

import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Enums.Priority;
import com.vendorinbox.domain.Models.ExtractedFields;
import com.vendorinbox.domain.Models.SuggestedAction;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.bsc.langgraph4j.state.AgentState;

/** Typed view over the LangGraph4j state map. Nodes return partial updates keyed by the constants below. */
public class DocumentState extends AgentState {

    public static final String CONTENT = "content";
    public static final String FORMAT = "format";
    public static final String METADATA = "metadata";
    public static final String DOC_TYPE = "docType";
    public static final String AREA = "area";
    public static final String REQUIRED_FIELDS = "requiredFields";
    public static final String EXTRACTED = "extracted";
    public static final String MISSING = "missingFields";
    public static final String WARNINGS = "validationWarnings";
    public static final String PRIORITY = "priority";
    public static final String PRIORITY_REASON = "priorityReason";
    public static final String ACTIONS = "suggestedActions";
    public static final String ERROR = "error";

    public DocumentState(Map<String, Object> init) {
        super(init);
    }

    public String content() { return this.<String>value(CONTENT).orElse(""); }

    public ContentFormat format() { return this.<ContentFormat>value(FORMAT).orElse(ContentFormat.TEXT); }

    public Map<String, String> metadata() { return this.<Map<String, String>>value(METADATA).orElse(Map.of()); }

    public Optional<DocType> docType() { return value(DOC_TYPE); }

    public Optional<Area> area() { return value(AREA); }

    public List<String> requiredFields() { return this.<List<String>>value(REQUIRED_FIELDS).orElse(List.of()); }

    public Optional<ExtractedFields> extracted() { return value(EXTRACTED); }

    public List<String> missingFields() { return this.<List<String>>value(MISSING).orElse(List.of()); }

    public List<String> validationWarnings() { return this.<List<String>>value(WARNINGS).orElse(List.of()); }

    public Optional<Priority> priority() { return value(PRIORITY); }

    public Optional<String> priorityReason() { return value(PRIORITY_REASON); }

    public List<SuggestedAction> suggestedActions() {
        return this.<List<SuggestedAction>>value(ACTIONS).orElse(List.of());
    }

    public Optional<String> error() { return value(ERROR); }
}
