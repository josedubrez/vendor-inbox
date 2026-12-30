package com.vendorinbox.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class DomainToolsTest {
    private final DomainTools tools = new DomainTools();

    @Test
    void catalogCoversTheFiveDocumentTypes() {
        assertThat(tools.getDocumentCatalog()).extracting("type").containsExactlyInAnyOrder(
                "FACTURA_PROVEEDOR", "ORDEN_COMPRA_PROVEEDOR", "REMITO_ENTREGA", "NOTA_CREDITO", "PEDIDO_COTIZACION");
    }

    @Test
    void policiesCoverTheThreeAreas() {
        assertThat(tools.getAreaPolicies()).extracting("area")
                .containsExactlyInAnyOrder("COMPRAS", "FINANZAS_CUENTAS_A_PAGAR", "DEPOSITO_LOGISTICA");
    }

    @Test
    void completeDocumentCanBeMarkedReadyWithApproval() {
        var actions = tools.listAvailableDocActions("FACTURA_PROVEEDOR", List.of()).availableActions();
        assertThat(actions).anySatisfy(a -> {
            assertThat(a.code()).isEqualTo("MARK_READY_FOR_ERP_SYNC");
            assertThat(a.requiresApproval()).isTrue();
        });
    }

    @Test
    void missingFieldsSuggestRequestingThemWithMissingParams() {
        var actions = tools.listAvailableDocActions("FACTURA_PROVEEDOR", List.of("dueDate")).availableActions();
        assertThat(actions).extracting("code").doesNotContain("MARK_READY_FOR_ERP_SYNC");
        assertThat(actions).anySatisfy(a -> {
            assertThat(a.code()).isEqualTo("REQUEST_MISSING_DATA");
            assertThat(a.missingParams()).containsExactly("dueDate");
        });
    }
}
