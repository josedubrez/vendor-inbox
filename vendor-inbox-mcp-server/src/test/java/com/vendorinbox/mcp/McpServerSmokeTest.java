package com.vendorinbox.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import io.modelcontextprotocol.client.McpClient;
import io.modelcontextprotocol.client.transport.HttpClientStreamableHttpTransport;
import io.modelcontextprotocol.spec.McpSchema;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Proves the server starts and exposes the three read-only tools over streamable HTTP. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class McpServerSmokeTest {

    @LocalServerPort int port;

    @Test
    void exposesReadOnlyToolsOverHttp() {
        var transport = HttpClientStreamableHttpTransport.builder("http://localhost:" + port).build();
        try (var client = McpClient.sync(transport).build()) {
            client.initialize();
            assertThat(client.listTools().tools()).extracting(McpSchema.Tool::name)
                    .containsExactlyInAnyOrder("getDocumentCatalog", "getAreaPolicies", "listAvailableDocActions");
            var result = client.callTool(new McpSchema.CallToolRequest("listAvailableDocActions",
                    Map.of("docType", "FACTURA_PROVEEDOR", "missingFields", java.util.List.of("dueDate"))));
            assertThat(result.isError()).isNotEqualTo(true);
            assertThat(result.content().toString()).contains("REQUEST_MISSING_DATA");
        }
    }
}
