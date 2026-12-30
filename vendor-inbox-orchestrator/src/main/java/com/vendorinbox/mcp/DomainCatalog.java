package com.vendorinbox.mcp;

import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.SuggestedAction;
import java.util.List;

/** Read-only view of the domain MCP server (Phase 1). */
public interface DomainCatalog {

    record CatalogEntry(DocType type, Area area, List<String> keywords, List<String> requiredFields) {}

    List<CatalogEntry> catalog();

    /** Suggestions only: nothing is executed. */
    List<SuggestedAction> suggestedActions(DocType type, List<String> missingFields);
}
