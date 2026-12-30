package com.vendorinbox.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.DocType;
import org.junit.jupiter.api.Test;

class DocumentClassifierTest {
    private final DocumentClassifier classifier = new DocumentClassifier(new FakeDomainCatalog());

    @Test
    void invoiceGoesToAccountsPayable() {
        var entry = classifier.classify("FACTURA A Nro 0001-123 CAE 123456").orElseThrow();
        assertThat(entry.type()).isEqualTo(DocType.FACTURA_PROVEEDOR);
        assertThat(entry.area()).isEqualTo(Area.FINANZAS_CUENTAS_A_PAGAR);
    }

    @Test
    void deliveryNoteGoesToWarehouse() {
        var entry = classifier.classify("Remito de entrega 0005-77").orElseThrow();
        assertThat(entry.type()).isEqualTo(DocType.REMITO_ENTREGA);
        assertThat(entry.area()).isEqualTo(Area.DEPOSITO_LOGISTICA);
    }

    @Test
    void creditNoteWinsOverGenericMatches() {
        assertThat(classifier.classify("Nota de crédito sobre factura 10 (credit note)").orElseThrow().type())
                .isEqualTo(DocType.NOTA_CREDITO);
    }

    @Test
    void unknownContentIsNotClassified() {
        assertThat(classifier.classify("hola, quería saludarlos")).isEmpty();
    }
}
