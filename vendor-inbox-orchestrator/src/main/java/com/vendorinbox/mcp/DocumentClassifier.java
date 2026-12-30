package com.vendorinbox.mcp;

import com.vendorinbox.mcp.DomainCatalog.CatalogEntry;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Component;

/** Deterministic classification by the keywords the MCP catalog publishes. */
@Component
public class DocumentClassifier {

    private final DomainCatalog catalog;

    public DocumentClassifier(DomainCatalog catalog) {
        this.catalog = catalog;
    }

    /** Entry with the most keyword hits; catalog order breaks ties; empty when nothing matches. */
    public Optional<CatalogEntry> classify(String content) {
        String text = content.toLowerCase(Locale.ROOT);
        List<CatalogEntry> entries = catalog.catalog();
        return entries.stream()
                .filter(e -> hits(e, text) > 0)
                .max(Comparator.comparingInt((CatalogEntry e) -> hits(e, text))
                        .thenComparing(e -> -entries.indexOf(e)));
    }

    private static int hits(CatalogEntry entry, String text) {
        return entry.keywords().stream().filter(k -> text.contains(k.toLowerCase(Locale.ROOT))).mapToInt(k -> 1).sum();
    }
}
