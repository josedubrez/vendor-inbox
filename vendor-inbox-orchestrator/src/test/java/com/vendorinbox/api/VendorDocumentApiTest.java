package com.vendorinbox.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Models.ExtractedFields;
import com.vendorinbox.extraction.FieldExtractor;
import com.vendorinbox.mcp.FakeCatalogConfig;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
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
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Full flow through HTTP, graph, mocked MCP catalog and stub extractor, against real PostgreSQL. */
@SpringBootTest(properties = "spring.ai.mcp.client.enabled=false")
@AutoConfigureMockMvc
@WithMockUser(roles = "ADMIN")
@Testcontainers
@Import({FakeCatalogConfig.class, VendorDocumentApiTest.StubExtractorConfig.class})
class VendorDocumentApiTest {

    static final AtomicInteger EXTRACTIONS = new AtomicInteger();
    static final AtomicReference<ContentFormat> LAST_FORMAT = new AtomicReference<>();
    static final AtomicReference<Map<String, String>> LAST_METADATA = new AtomicReference<>();
    static final JsonMapper MAPPER = new JsonMapper();

    @TestConfiguration
    static class StubExtractorConfig {
        /**
         * Text: reads "key: value" lines and keeps "x-*" lines as additional fields.
         * JSON: understands Spanish or English field names and keeps every other key as an additional field.
         * "boom" in the payload simulates an LLM outage.
         */
        @Bean
        @Primary
        FieldExtractor stubExtractor() {
            return (type, content, format, metadata) -> {
                EXTRACTIONS.incrementAndGet();
                LAST_FORMAT.set(format);
                LAST_METADATA.set(metadata);
                if (content.contains("boom")) {
                    throw new IllegalStateException("LLM unavailable");
                }
                return format == ContentFormat.JSON ? fromJson(content) : fromText(content);
            };
        }

        private static ExtractedFields fromText(String content) {
            Map<String, String> extra = new LinkedHashMap<>();
            content.lines().filter(l -> l.startsWith("x-") && l.contains(":")).forEach(l -> {
                int i = l.indexOf(':');
                extra.put(l.substring(0, i), l.substring(i + 1).trim());
            });
            return new ExtractedFields(line(content, "issuer"), line(content, "number"),
                    date(line(content, "date")), date(line(content, "due")), null, null,
                    line(content, "total") == null ? null : new BigDecimal(line(content, "total")),
                    line(content, "currency"), extra);
        }

        private static ExtractedFields fromJson(String content) {
            JsonNode n = MAPPER.readTree(content);
            Set<String> known = Set.of("emisor", "issuer", "numero", "number", "fecha", "date", "vencimiento", "due",
                    "total", "moneda", "currency");
            Map<String, String> extra = new LinkedHashMap<>();
            n.properties().forEach(e -> {
                if (!known.contains(e.getKey())) {
                    extra.put(e.getKey(), e.getValue().asString());
                }
            });
            String total = first(n, "total");
            return new ExtractedFields(first(n, "emisor", "issuer"), first(n, "numero", "number"),
                    date(first(n, "fecha", "date")), date(first(n, "vencimiento", "due")), null, null,
                    total == null ? null : new BigDecimal(total), first(n, "moneda", "currency"), extra);
        }

        private static String first(JsonNode n, String... names) {
            for (String name : names) {
                if (n.has(name)) {
                    return n.get(name).asString();
                }
            }
            return null;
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
        LAST_FORMAT.set(null);
        LAST_METADATA.set(null);
    }

    private ResultActions raw(String body) throws Exception {
        return mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions submit(String vendor, String docType, String number, String content) throws Exception {
        String body = """
                {"vendorId":"%s","docType":%s,"documentNumber":%s,"content":%s}""".formatted(vendor,
                docType == null ? "null" : "\"" + docType + "\"",
                number == null ? "null" : "\"" + number + "\"",
                MAPPER.writeValueAsString(content));
        return raw(body);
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
        String id = MAPPER.readTree(body).get("id").asString();

        mvc.perform(get("/api/vendor-documents/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vendorId").value("reader"))
                .andExpect(jsonPath("$.format").value("TEXT"))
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

    // ---- vendors sending different formats and fields ----

    @Test
    void jsonObjectWithSpanishFieldNamesIsAcceptedAndKeepsEveryExtraField() throws Exception {
        raw("""
                {"vendorId":"json-vendor","content":{"tipo":"factura","emisor":"ACME SA","numero":"J-1",
                 "fecha":"2099-01-01","vencimiento":"2099-02-01","total":500,"moneda":"ARS",
                 "cuit":"30-11111111-1","orden_compra":"OC-77"}}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.format").value("JSON"))
                .andExpect(jsonPath("$.processingStatus").value("CLASSIFIED"))
                .andExpect(jsonPath("$.result.docType").value("FACTURA_PROVEEDOR"))
                .andExpect(jsonPath("$.result.extractedFields.documentNumber").value("J-1"))
                .andExpect(jsonPath("$.result.extractedFields.additionalFields.cuit").value("30-11111111-1"))
                .andExpect(jsonPath("$.result.extractedFields.additionalFields.orden_compra").value("OC-77"));
        assertThat(LAST_FORMAT.get()).isEqualTo(ContentFormat.JSON);
    }

    @Test
    void jsonSentAsAStringIsDetectedAsJson() throws Exception {
        submit("json-string", null, null,
                "{\"tipo\":\"factura\",\"issuer\":\"ACME\",\"number\":\"J-2\",\"date\":\"2099-01-01\","
                        + "\"due\":\"2099-02-01\",\"total\":10,\"currency\":\"USD\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.format").value("JSON"))
                .andExpect(jsonPath("$.result.extractedFields.documentNumber").value("J-2"));
    }

    @Test
    void xmlAndCsvAreDetectedAndStored() throws Exception {
        String xml = submit("xml-vendor", null, null, "<factura><numero>X-1</numero><emisor>ACME</emisor></factura>")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.format").value("XML"))
                .andReturn().getResponse().getContentAsString();
        String csv = submit("csv-vendor", null, null, "tipo,numero\nfactura,C-1")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.format").value("CSV"))
                .andReturn().getResponse().getContentAsString();

        mvc.perform(get("/api/vendor-documents/" + MAPPER.readTree(xml).get("id").asString()))
                .andExpect(jsonPath("$.format").value("XML"));
        mvc.perform(get("/api/vendor-documents/" + MAPPER.readTree(csv).get("id").asString()))
                .andExpect(jsonPath("$.format").value("CSV"));
        assertThat(LAST_FORMAT.get()).isEqualTo(ContentFormat.CSV);
    }

    @Test
    void declaredFormatWinsOverDetectionAndInvalidFormatIsRejected() throws Exception {
        raw("{\"vendorId\":\"declared\",\"format\":\"csv\",\"content\":\"FACTURA A plain text\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.format").value("CSV"));
        raw("{\"vendorId\":\"declared2\",\"format\":\"AUTO\",\"content\":\"FACTURA A plain text\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.format").value("TEXT"));
        raw("{\"vendorId\":\"declared3\",\"format\":\"pdf\",\"content\":\"FACTURA A\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void vendorMetadataIsStoredPassedToTheExtractorAndReturned() throws Exception {
        String body = raw("""
                {"vendorId":"meta-vendor","content":"FACTURA A\\nnumber: M-1",
                 "metadata":{"cuit":"30-1","po":{"n":7},"canal":"portal"}}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        assertThat(LAST_METADATA.get()).containsEntry("cuit", "30-1").containsEntry("canal", "portal")
                .containsEntry("po", "{\"n\":7}");
        mvc.perform(get("/api/vendor-documents/" + MAPPER.readTree(body).get("id").asString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metadata.cuit").value("30-1"))
                .andExpect(jsonPath("$.metadata.canal").value("portal"))
                .andExpect(jsonPath("$.metadata.po").value("{\"n\":7}"));
    }

    @Test
    void additionalFieldsFromTextAreStoredAndReadBack() throws Exception {
        String body = submit("extra-text", null, null, COMPLETE_INVOICE + "\nx-cuit: 30-2\nx-terms: 30 days")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.extractedFields.additionalFields['x-cuit']").value("30-2"))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(get("/api/vendor-documents/" + MAPPER.readTree(body).get("id").asString()))
                .andExpect(jsonPath("$.result.extractedFields.additionalFields['x-terms']").value("30 days"));
    }

    @Test
    void documentsWithoutExtraFieldsStillReturnAnEmptyMetadataObject() throws Exception {
        String body = submit("plain", null, null, COMPLETE_INVOICE).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        mvc.perform(get("/api/vendor-documents/" + MAPPER.readTree(body).get("id").asString()))
                .andExpect(jsonPath("$.metadata").isEmpty());
    }
}
