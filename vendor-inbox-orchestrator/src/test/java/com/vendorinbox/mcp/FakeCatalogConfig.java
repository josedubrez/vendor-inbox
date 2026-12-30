package com.vendorinbox.mcp;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/** Replaces the MCP-backed catalog in tests that run with spring.ai.mcp.client.enabled=false. */
@TestConfiguration
public class FakeCatalogConfig {
    @Bean
    DomainCatalog domainCatalog() {
        return new FakeDomainCatalog();
    }
}
