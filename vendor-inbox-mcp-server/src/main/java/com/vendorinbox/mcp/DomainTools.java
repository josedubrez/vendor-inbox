package com.vendorinbox.mcp;

import com.vendorinbox.mcp.Dtos.AreaPolicy;
import com.vendorinbox.mcp.Dtos.DocAction;
import com.vendorinbox.mcp.Dtos.DocActions;
import com.vendorinbox.mcp.Dtos.DocTypeEntry;
import java.util.ArrayList;
import java.util.List;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;

/** Read-only domain tools (Phase 1). Static mock data; no side effects. */
@Component
public class DomainTools {

    static final List<DocTypeEntry> CATALOG = List.of(
            new DocTypeEntry("FACTURA_PROVEEDOR", "FINANZAS_CUENTAS_A_PAGAR",
                    List.of("factura", "invoice", "cae"),
                    List.of("issuerName", "documentNumber", "issueDate", "total", "currency", "dueDate")),
            new DocTypeEntry("ORDEN_COMPRA_PROVEEDOR", "COMPRAS",
                    List.of("orden de compra", "purchase order", "oc "),
                    List.of("issuerName", "documentNumber", "issueDate", "total", "currency")),
            new DocTypeEntry("REMITO_ENTREGA", "DEPOSITO_LOGISTICA",
                    List.of("remito", "delivery note", "entrega"),
                    List.of("issuerName", "documentNumber", "issueDate")),
            new DocTypeEntry("NOTA_CREDITO", "FINANZAS_CUENTAS_A_PAGAR",
                    List.of("nota de credito", "nota de crédito", "credit note"),
                    List.of("issuerName", "documentNumber", "issueDate", "total", "currency")),
            new DocTypeEntry("PEDIDO_COTIZACION", "COMPRAS",
                    List.of("cotizacion", "cotización", "pedido", "quotation", "quote"),
                    List.of("issuerName", "documentNumber", "issueDate")));

    static final List<AreaPolicy> POLICIES = List.of(
            new AreaPolicy("COMPRAS", "Reviews purchase orders and quotations", true),
            new AreaPolicy("FINANZAS_CUENTAS_A_PAGAR", "Reviews invoices and credit notes", true),
            new AreaPolicy("DEPOSITO_LOGISTICA", "Reviews delivery notes", false));

    @McpTool(name = "getDocumentCatalog", description = "Lists document types with their owning area, classification keywords and required fields")
    public List<DocTypeEntry> getDocumentCatalog() {
        return CATALOG;
    }

    @McpTool(name = "getAreaPolicies", description = "Lists area policies")
    public List<AreaPolicy> getAreaPolicies() {
        return POLICIES;
    }

    @McpTool(name = "listAvailableDocActions", description = "Suggests (never executes) the actions applicable to a document type given its missing fields")
    public DocActions listAvailableDocActions(
            @McpToolParam(description = "Document type, e.g. FACTURA_PROVEEDOR") String docType,
            @McpToolParam(description = "Required fields that are missing; empty when none", required = false) List<String> missingFields) {
        List<String> missing = missingFields == null ? List.of() : missingFields;
        List<DocAction> actions = new ArrayList<>();
        if (missing.isEmpty()) {
            actions.add(new DocAction("MARK_READY_FOR_ERP_SYNC", "Marcar listo para sincronización con ERP", true, List.of()));
        } else {
            actions.add(new DocAction("REQUEST_MISSING_DATA", "Solicitar dato faltante al proveedor", false, missing));
        }
        actions.add(new DocAction("ROUTE_TO_PURCHASING_REVIEW", "Derivar a revisión de Compras", false, List.of()));
        return new DocActions(docType, List.copyOf(actions));
    }
}
