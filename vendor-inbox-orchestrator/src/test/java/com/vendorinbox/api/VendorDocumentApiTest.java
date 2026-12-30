package com.vendorinbox.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.ExtractedFields;
import com.vendorinbox.extraction.FieldExtractor;
import com.vendorinbox.mcp.FakeCatalogConfig;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Full flow through HTTP, graph, mocked MCP catalog and stub extractor, against real PostgreSQL. */
@SpringBootTest(properties = "spring.ai.mcp.client.enabled=false")
@AutoConfigureMockMvc
@Testcontainers
@Import({FakeCatalogConfig.class, VendorDocumentApiTest.StubExtractorConfig.class})
class VendorDocumentApiTest {

    static final AtomicInteger EXTRACTIONS = new AtomicInteger();

    @TestConfiguration
    static class StubExtractorConfig {
        /** Reads "key: value" lines; "boom" in the text simulates an LLM outage. */
        @Bean
        @Primary
        FieldExtractor stubExtractor() {
            return (DocType type, String content) -> {
                EXTRACTIONS.incrementAndGet();
                if (content.contains("boom")) {
                    throw new IllegalStateException("LLM unavailable");
                }
                return new ExtractedFields(line(content, "issuer"), line(content, "number"),
                        date(line(content, "date")), date(line(content, "due")), null, null,
                        line(content, "total") == null ? null : new BigDecimal(line(content, "total")),
                        line(content, "currency"));
            };
        }

        private static String line(String content, String key) {
            return content.lines().filter(l -> l.startsWith(key + ":")).map(l -> l.substring(key.length() + 1).trim())
                    .findFirst().orElse(null);
        }

        private static LocalDate date(String v) {
            return v == null ? null : LocalDate.parse(v);
        }
    }

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired MockMvc mvc;

    @BeforeEach
    void reset() {
        EXTRACTIONS.set(0);
    }

    private ResultActions submit(String vendor, String docType, String number, String content) throws Exception {
        String body = """
                {"vendorId":"%s","docType":%s,"documentNumber":%s,"content":%s}""".formatted(vendor,
                docType == null ? "null" : "\"" + docType + "\"",
                number == null ? "null" : "\"" + number + "\"",
                new tools.jackson.databind.json.JsonMapper().writeValueAsString(content));
        return mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static final String COMPLETE_INVOICE = """
            FACTURA A
            issuer: ACME SA
            number: 0001-100
            date: 2099-01-01
            due: 2099-02-01
            total: 1000
            currency: ARS""";

    @Test
    void completeInvoiceIsClassifiedAndReadyForFutureSync() throws Exception {
        submit("complete", null, null, COMPLETE_INVOICE)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.duplicate").value(false))
                .andExpect(jsonPath("$.processingStatus").value("CLASSIFIED"))
                .andExpect(jsonPath("$.syncStatus").value("PENDING_SYNC"))
                .andExpect(jsonPath("$.result.docType").value("FACTURA_PROVEEDOR"))
                .andExpect(jsonPath("$.result.area").value("FINANZAS_CUENTAS_A_PAGAR"))
                .andExpect(jsonPath("$.result.priority").value("P3"))
                .andExpect(jsonPath("$.result.priorityReason").isNotEmpty())
                .andExpect(jsonPath("$.result.missingFields").isEmpty())
                .andExpect(jsonPath("$.result.suggestedActions[0].code").value("MARK_READY_FOR_ERP_SYNC"))
                .andExpect(jsonPath("$.result.suggestedActions[0].requiresApproval").value(true));
    }

    @Test
    void missingRequiredFieldsNeedReviewAndAreNotSyncable() throws Exception {
        submit("missing", null, null, "FACTURA A\nissuer: ACME SA\nnumber: 7\ndate: 2099-01-01\ntotal: 10\ncurrency: ARS")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.processingStatus").value("NEEDS_REVIEW"))
                .andExpect(jsonPath("$.syncStatus").value("NOT_SYNCED"))
                .andExpect(jsonPath("$.result.missingFields[0]").value("dueDate"))
                .andExpect(jsonPath("$.result.priority").value("P2"))
                .andExpect(jsonPath("$.result.suggestedActions[0].code").value("REQUEST_MISSING_DATA"))
                .andExpect(jsonPath("$.result.suggestedActions[0].missingParams[0]").value("dueDate"));
    }

    @Test
    void duplicateIsNotReprocessed() throws Exception {
        String first = submit("dup", "FACTURA_PROVEEDOR", "0001-1", COMPLETE_INVOICE)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(EXTRACTIONS).hasValue(1);

        // same identity, different content: still a duplicate
        submit("dup", "factura_proveedor", "0001-1", COMPLETE_INVOICE + "\nnote: resent")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(true))
                .andExpect(jsonPath("$.processingStatus").value("CLASSIFIED"))
                .andExpect(jsonPath("$.result").doesNotExist());
        assertThat(EXTRACTIONS).hasValue(1);
        assertThat(first).contains("\"duplicate\":false");
    }

    @Test
    void sameContentFromAnotherVendorIsNotADuplicate() throws Exception {
        submit("vendor-a", null, null, COMPLETE_INVOICE).andExpect(status().isCreated());
        submit("vendor-b", null, null, COMPLETE_INVOICE).andExpect(status().isCreated());
    }

    @Test
    void unclassifiableDocumentNeedsReview() throws Exception {
        submit("unknown", null, null, "hola, queria saludarlos")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.processingStatus").value("NEEDS_REVIEW"))
                .andExpect(jsonPath("$.syncStatus").value("NOT_SYNCED"))
                .andExpect(jsonPath("$.result.docType").doesNotExist())
                .andExpect(jsonPath("$.result.error").value("Document type could not be classified"));
        assertThat(EXTRACTIONS).hasValue(0);
    }

    @Test
    void extractionFailureKeepsClassificationAndNeedsReview() throws Exception {
        submit("outage", null, null, "FACTURA A boom")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.processingStatus").value("NEEDS_REVIEW"))
                .andExpect(jsonPath("$.result.docType").value("FACTURA_PROVEEDOR"))
                .andExpect(jsonPath("$.result.error").value(org.hamcrest.Matchers.containsString("LLM unavailable")));
    }

    @Test
    void storedDocumentCanBeReadBackWithItsFullResult() throws Exception {
        String body = submit("reader", null, null, COMPLETE_INVOICE).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = new tools.jackson.databind.json.JsonMapper().readTree(body).get("id").asString();

        mvc.perform(get("/api/vendor-documents/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vendorId").value("reader"))
                .andExpect(jsonPath("$.content").value(org.hamcrest.Matchers.containsString("FACTURA A")))
                .andExpect(jsonPath("$.result.docType").value("FACTURA_PROVEEDOR"))
                .andExpect(jsonPath("$.result.extractedFields.documentNumber").value("0001-100"))
                .andExpect(jsonPath("$.result.extractedFields.dueDate").value("2099-02-01"))
                .andExpect(jsonPath("$.result.priority").value("P3"))
                .andExpect(jsonPath("$.result.processingStatus").value("CLASSIFIED"))
                .andExpect(jsonPath("$.result.syncStatus").value("PENDING_SYNC"))
                .andExpect(jsonPath("$.result.suggestedActions[0].code").value("MARK_READY_FOR_ERP_SYNC"));
    }

    @Test
    void listShowsRecentDocumentsWithSummaryFields() throws Exception {
        submit("lister", null, null, COMPLETE_INVOICE).andExpect(status().isCreated());
        mvc.perform(get("/api/vendor-documents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.vendorId=='lister')].documentNumber").value("0001-100"))
                .andExpect(jsonPath("$[?(@.vendorId=='lister')].docType").value("FACTURA_PROVEEDOR"))
                .andExpect(jsonPath("$[?(@.vendorId=='lister')].processingStatus").value("CLASSIFIED"));
    }

    @Test
    void unknownDocumentIsNotFound() throws Exception {
        mvc.perform(get("/api/vendor-documents/" + java.util.UUID.randomUUID())).andExpect(status().isNotFound());
    }

    @Test
    void blankContentIsRejected() throws Exception {
        submit("bad", null, null, "  ").andExpect(status().isBadRequest());
    }
}
