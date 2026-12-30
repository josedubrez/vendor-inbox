package com.vendorinbox.mcp;

import com.vendorinbox.domain.Enums.Area;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.SuggestedAction;
import java.util.ArrayList;
import java.util.List;

/** Test double mirroring the MCP server catalog. */
public class FakeDomainCatalog implements DomainCatalog {

    @Override
    public List<CatalogEntry> catalog() {
        return List.of(
                new CatalogEntry(DocType.FACTURA_PROVEEDOR, Area.FINANZAS_CUENTAS_A_PAGAR,
                        List.of("factura", "invoice", "cae"),
                        List.of("issuerName", "documentNumber", "issueDate", "total", "currency", "dueDate")),
                new CatalogEntry(DocType.ORDEN_COMPRA_PROVEEDOR, Area.COMPRAS,
                        List.of("orden de compra", "purchase order"),
                        List.of("issuerName", "documentNumber", "issueDate", "total", "currency")),
                new CatalogEntry(DocType.REMITO_ENTREGA, Area.DEPOSITO_LOGISTICA,
                        List.of("remito", "delivery note"),
                        List.of("issuerName", "documentNumber", "issueDate")),
                new CatalogEntry(DocType.NOTA_CREDITO, Area.FINANZAS_CUENTAS_A_PAGAR,
                        List.of("nota de credito", "nota de crédito", "credit note"),
                        List.of("issuerName", "documentNumber", "issueDate", "total", "currency")),
                new CatalogEntry(DocType.PEDIDO_COTIZACION, Area.COMPRAS,
                        List.of("cotizacion", "cotización", "pedido", "quotation"),
                        List.of("issuerName", "documentNumber", "issueDate")));
    }

    @Override
    public List<SuggestedAction> suggestedActions(DocType type, List<String> missingFields) {
        List<SuggestedAction> actions = new ArrayList<>();
        if (missingFields.isEmpty()) {
            actions.add(new SuggestedAction("MARK_READY_FOR_ERP_SYNC", "Marcar listo para sincronización con ERP", true, List.of()));
        } else {
            actions.add(new SuggestedAction("REQUEST_MISSING_DATA", "Solicitar dato faltante al proveedor", false, missingFields));
        }
        actions.add(new SuggestedAction("ROUTE_TO_PURCHASING_REVIEW", "Derivar a revisión de Compras", false, List.of()));
        return actions;
    }
}
