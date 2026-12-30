package com.vendorinbox.graph;

import static org.bsc.langgraph4j.StateGraph.END;
import static org.bsc.langgraph4j.StateGraph.START;
import static org.bsc.langgraph4j.action.AsyncEdgeAction.edge_async;
import static org.bsc.langgraph4j.action.AsyncNodeAction.node_async;

import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Enums.ProcessingStatus;
import com.vendorinbox.domain.Enums.SyncStatus;
import com.vendorinbox.domain.Models.ProcessingResult;
import com.vendorinbox.extraction.DocumentValidator;
import com.vendorinbox.extraction.FieldExtractor;
import com.vendorinbox.mcp.DocumentClassifier;
import com.vendorinbox.mcp.DomainCatalog;
import com.vendorinbox.priority.PriorityPolicy;
import java.util.HashMap;
import java.util.Map;
import org.bsc.langgraph4j.CompiledGraph;
import org.bsc.langgraph4j.GraphStateException;
import org.bsc.langgraph4j.StateGraph;
import org.bsc.langgraph4j.action.NodeAction;
import org.springframework.stereotype.Component;

/**
 * classify -> extract -> validate -> prioritize -> suggestActions -> finalize.
 * Any node failure or an unclassifiable document short-circuits to finalize with NEEDS_REVIEW.
 */
@Component
public class DocumentGraph {

    static final String MARK_READY = "MARK_READY_FOR_ERP_SYNC";

    private final CompiledGraph<DocumentState> graph;

    public DocumentGraph(DocumentClassifier classifier, FieldExtractor extractor, DocumentValidator validator,
                         PriorityPolicy priorityPolicy, DomainCatalog catalog) throws GraphStateException {
        var g = new StateGraph<>(DocumentState::new);
        g.addNode("classify", node_async(safe(s -> {
            var entry = classifier.classify(s.content());
            if (entry.isEmpty()) {
                return Map.of(DocumentState.ERROR, "Document type could not be classified");
            }
            return Map.of(DocumentState.DOC_TYPE, entry.get().type(), DocumentState.AREA, entry.get().area(),
                    DocumentState.REQUIRED_FIELDS, entry.get().requiredFields());
        })));
        g.addNode("extract", node_async(safe(s ->
                Map.of(DocumentState.EXTRACTED,
                        extractor.extract(s.docType().orElseThrow(), s.content(), s.format(), s.metadata())))));
        g.addNode("validate", node_async(safe(s -> {
            var v = validator.validate(s.extracted().orElse(null), s.requiredFields());
            return Map.of(DocumentState.MISSING, v.missingFields(), DocumentState.WARNINGS, v.warnings());
        })));
        g.addNode("prioritize", node_async(safe(s -> {
            var d = priorityPolicy.decide(s.extracted().orElse(null), s.missingFields(), s.validationWarnings());
            return Map.of(DocumentState.PRIORITY, d.priority(), DocumentState.PRIORITY_REASON, d.reason());
        })));
        g.addNode("suggestActions", node_async(safe(s ->
                Map.of(DocumentState.ACTIONS, catalog.suggestedActions(s.docType().orElseThrow(), s.missingFields())))));
        g.addNode("finalize", node_async(s -> Map.of()));

        g.addEdge(START, "classify");
        route(g, "classify", "extract");
        route(g, "extract", "validate");
        route(g, "validate", "prioritize");
        route(g, "prioritize", "suggestActions");
        g.addEdge("suggestActions", "finalize");
        g.addEdge("finalize", END);
        this.graph = g.compile();
    }

    public ProcessingResult run(String content, ContentFormat format, Map<String, String> metadata) {
        DocumentState end = graph.invoke(Map.of(DocumentState.CONTENT, content, DocumentState.FORMAT, format,
                        DocumentState.METADATA, new HashMap<>(metadata)))
                .orElseThrow(() -> new IllegalStateException("Graph produced no state"));
        return toResult(end);
    }

    static ProcessingResult toResult(DocumentState s) {
        boolean needsReview = s.error().isPresent() || !s.missingFields().isEmpty() || !s.validationWarnings().isEmpty();
        ProcessingStatus processing = needsReview ? ProcessingStatus.NEEDS_REVIEW : ProcessingStatus.CLASSIFIED;
        boolean readyForSync = !needsReview && s.suggestedActions().stream().anyMatch(a -> MARK_READY.equals(a.code()));
        return new ProcessingResult(s.docType().orElse(null), s.area().orElse(null), s.extracted().orElse(null),
                s.missingFields(), s.validationWarnings(), s.priority().orElse(null), s.priorityReason().orElse(null),
                s.suggestedActions(), processing, readyForSync ? SyncStatus.PENDING_SYNC : SyncStatus.NOT_SYNCED,
                s.error().orElse(null));
    }

    private static NodeAction<DocumentState> safe(NodeAction<DocumentState> step) {
        return s -> {
            try {
                return new HashMap<>(step.apply(s));
            } catch (Exception e) {
                return Map.of(DocumentState.ERROR, e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        };
    }

    private static void route(StateGraph<DocumentState> g, String from, String next) throws GraphStateException {
        g.addConditionalEdges(from, edge_async(s -> s.error().isPresent() ? "finalize" : next),
                Map.of("finalize", "finalize", next, next));
    }
}
