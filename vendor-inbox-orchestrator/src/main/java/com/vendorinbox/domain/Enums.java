package com.vendorinbox.domain;

public final class Enums {
    private Enums() {}

    public enum DocType { FACTURA_PROVEEDOR, ORDEN_COMPRA_PROVEEDOR, REMITO_ENTREGA, NOTA_CREDITO, PEDIDO_COTIZACION }

    public enum Area { COMPRAS, FINANZAS_CUENTAS_A_PAGAR, DEPOSITO_LOGISTICA }

    public enum Priority { P0, P1, P2, P3 }

    /** RECEIVED is the in-flight state before the graph finishes. */
    public enum ProcessingStatus { RECEIVED, CLASSIFIED, NEEDS_REVIEW }

    public enum ContentFormat { TEXT, JSON, XML, CSV }

    public enum SyncStatus { NOT_SYNCED, PENDING_SYNC }
}
