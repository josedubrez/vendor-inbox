package com.vendorinbox.mcp;

import java.util.List;

public final class Dtos {
    private Dtos() {}

    public record DocTypeEntry(String type, String area, List<String> keywords, List<String> requiredFields) {}

    public record AreaPolicy(String area, String description, boolean requiresApprovalForErpSync) {}

    public record DocAction(String code, String label, boolean requiresApproval, List<String> missingParams) {}

    public record DocActions(String docType, List<DocAction> availableActions) {}
}
