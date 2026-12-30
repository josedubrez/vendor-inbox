package com.vendorinbox.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import com.vendorinbox.domain.Enums.DocType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import java.util.List;

/** Runs against a live MCP server: MCP_SERVER_URL=http://localhost:8081 mvn verify -Dtest=McpDomainCatalogIT */
@SpringBootTest
@Testcontainers
@EnabledIfEnvironmentVariable(named = "MCP_SERVER_URL", matches = ".+")
class McpDomainCatalogIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired DomainCatalog catalog;

    @Test
    void readsCatalogAndActionsFromTheRealServer() {
        assertThat(catalog.catalog()).extracting("type").contains(DocType.FACTURA_PROVEEDOR, DocType.REMITO_ENTREGA);
        var actions = catalog.suggestedActions(DocType.FACTURA_PROVEEDOR, List.of("dueDate"));
        assertThat(actions).extracting("code").contains("REQUEST_MISSING_DATA");
        assertThat(actions.getFirst().missingParams()).containsExactly("dueDate");
    }
}
