package com.vendorinbox.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Enums.Priority;
import com.vendorinbox.domain.Enums.ProcessingStatus;
import com.vendorinbox.domain.Enums.SyncStatus;
import com.vendorinbox.domain.Models.ProcessingResult;
import java.util.List;
import com.vendorinbox.mcp.FakeCatalogConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest(properties = "spring.ai.mcp.client.enabled=false")
@Testcontainers
@Import(FakeCatalogConfig.class)
class DocumentRepositoryTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired DocumentRepository repo;

    @Test
    void sameKeyIsInsertedOnlyOnce() {
        String key = IdempotencyKey.of("v1", "FACTURA_PROVEEDOR", "A-1", "x");
        assertThat(repo.insertReceived(key, "v1", "content", ContentFormat.TEXT, java.util.Map.of())).isPresent();
        assertThat(repo.insertReceived(key, "v1", "other content", ContentFormat.TEXT, java.util.Map.of())).isEmpty();
        assertThat(repo.findByKey(key).orElseThrow().content()).isEqualTo("content");
    }

    @Test
    void keyUsesIdentityWhenAvailableAndContentOtherwise() {
        assertThat(IdempotencyKey.of("v1", "factura_proveedor", " A-1 ", "a"))
                .isEqualTo(IdempotencyKey.of("v1", "FACTURA_PROVEEDOR", "A-1", "b"));
        assertThat(IdempotencyKey.of("v1", null, null, "a")).isNotEqualTo(IdempotencyKey.of("v1", null, null, "b"));
        assertThat(IdempotencyKey.of("v1", null, null, "a")).isNotEqualTo(IdempotencyKey.of("v2", null, null, "a"));
    }

    @Test
    void resultKeepsProcessingAndSyncStatusSeparate() {
        String key = IdempotencyKey.of("v1", null, null, "result-test");
        var id = repo.insertReceived(key, "v1", "result-test", ContentFormat.TEXT, java.util.Map.of()).orElseThrow();
        assertThat(repo.findById(id).orElseThrow().processingStatus()).isEqualTo(ProcessingStatus.RECEIVED);
        repo.saveResult(id, new ProcessingResult(DocType.FACTURA_PROVEEDOR, Area.FINANZAS_CUENTAS_A_PAGAR, null,
                List.of("dueDate"), List.of(), Priority.P2, "missing data", List.of(),
                ProcessingStatus.NEEDS_REVIEW, SyncStatus.NOT_SYNCED, null));
        var stored = repo.findById(id).orElseThrow();
        assertThat(stored.processingStatus()).isEqualTo(ProcessingStatus.NEEDS_REVIEW);
        assertThat(stored.syncStatus()).isEqualTo(SyncStatus.NOT_SYNCED);
        assertThat(stored.priority()).isEqualTo("P2");
    }
}
