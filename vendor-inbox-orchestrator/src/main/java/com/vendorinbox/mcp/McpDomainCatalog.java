package com.vendorinbox.mcp;

import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.SuggestedAction;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.spec.McpSchema;
import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** {@link DomainCatalog} backed by the MCP server through the Spring AI MCP client. */
@Component
@ConditionalOnProperty(name = "spring.ai.mcp.client.enabled", havingValue = "true", matchIfMissing = true)
public class McpDomainCatalog implements DomainCatalog {

    private record ActionsPayload(String docType, List<SuggestedAction> availableActions) {}

    private final McpSyncClient client;
    private final JsonMapper json;

    public McpDomainCatalog(List<McpSyncClient> clients, JsonMapper json) {
        if (clients.isEmpty()) {
            throw new IllegalStateException("No MCP client configured (spring.ai.mcp.client.*)");
        }
        this.client = clients.getFirst();
        this.json = json;
    }

    @Override
    public List<CatalogEntry> catalog() {
        return json.readValue(call("getDocumentCatalog", Map.of()), new TypeReference<List<CatalogEntry>>() {});
    }

    @Override
    public List<SuggestedAction> suggestedActions(DocType type, List<String> missingFields) {
        String text = call("listAvailableDocActions", Map.of("docType", type.name(), "missingFields", missingFields));
        return json.readValue(text, ActionsPayload.class).availableActions();
    }

    private String call(String tool, Map<String, Object> args) {
        McpSchema.CallToolResult result = client.callTool(new McpSchema.CallToolRequest(tool, args));
        if (Boolean.TRUE.equals(result.isError())) {
            throw new IllegalStateException("MCP tool " + tool + " failed: " + result.content());
        }
        return result.content().stream()
                .filter(McpSchema.TextContent.class::isInstance)
                .map(c -> ((McpSchema.TextContent) c).text())
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("MCP tool " + tool + " returned no text"));
    }
}
