INSERT INTO vendor_document (id, idempotency_key, vendor_id, content, content_format, metadata, doc_type, area,
    extracted_fields, missing_fields, validation_warnings, priority, priority_reason, suggested_actions,
    processing_status, sync_status, created_at, updated_at) VALUES
('a0000000-0000-4000-8000-000000000001', 'seed-0001', 'acme-supplies',
 $c$FACTURA A
Emisor: ACME Supplies SA
CUIT: 30-71234567-9
Numero: 0001-00004521
Fecha de emision: 2026-01-20
Vencimiento: 2026-02-06
Orden de compra: OC-2026-0142
Condicion de pago: 30 dias fecha factura
Subtotal: 100000.00
IVA 21%: 21000.00
Total: 121000.00 ARS$c$,
 'TEXT', '{"cuit":"30-71234567-9","canal":"email"}'::jsonb, 'FACTURA_PROVEEDOR', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"ACME Supplies SA","documentNumber":"0001-00004521","issueDate":"2026-01-20","dueDate":"2026-02-06","subtotal":100000.00,"tax":21000.00,"total":121000.00,"currency":"ARS","additionalFields":{"cuit":"30-71234567-9","purchaseOrder":"OC-2026-0142","paymentTerms":"30 dias fecha factura"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P0', 'Overdue by 4 day(s)',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-02-10T13:05:00Z', '2026-02-10T13:05:04Z'),

('a0000000-0000-4000-8000-000000000002', 'seed-0002', 'northwind-parts',
 '{"tipo":"factura","emisor":"Northwind Parts SRL","cuit":"30-70555123-4","numero":"0003-00018877","fecha":"2026-03-01","vencimiento":"2026-03-30","subtotal":2024793.39,"iva":425206.61,"total":2450000.00,"moneda":"ARS","orden_compra":"OC-2026-0188","condicion_pago":"30 dias"}',
 'JSON', '{"cuit":"30-70555123-4","canal":"api"}'::jsonb, 'FACTURA_PROVEEDOR', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"Northwind Parts SRL","documentNumber":"0003-00018877","issueDate":"2026-03-01","dueDate":"2026-03-30","subtotal":2024793.39,"tax":425206.61,"total":2450000.00,"currency":"ARS","additionalFields":{"cuit":"30-70555123-4","purchaseOrder":"OC-2026-0188","paymentTerms":"30 dias"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P1', 'High amount (2450000.00)',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-03-01T15:20:00Z', '2026-03-01T15:20:03Z'),

('a0000000-0000-4000-8000-000000000003', 'seed-0003', 'ferreteria-delta',
 $c$<ordenCompra>
  <emisor>Ferreteria Delta SA</emisor>
  <cuit>30-69888777-2</cuit>
  <numero>OC-4500123</numero>
  <fecha>2026-02-15</fecha>
  <condicionPago>Contado contra entrega</condicionPago>
  <total moneda="ARS">380000.00</total>
</ordenCompra>$c$,
 'XML', '{"cuit":"30-69888777-2","canal":"edi"}'::jsonb, 'ORDEN_COMPRA_PROVEEDOR', 'COMPRAS',
 '{"issuerName":"Ferreteria Delta SA","documentNumber":"OC-4500123","issueDate":"2026-02-15","total":380000.00,"currency":"ARS","additionalFields":{"cuit":"30-69888777-2","paymentTerms":"Contado contra entrega"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P3', 'No urgency or validation issues',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-02-15T10:40:00Z', '2026-02-15T10:40:02Z'),

('a0000000-0000-4000-8000-000000000004', 'seed-0004', 'logistica-andina',
 $c$remito,emisor,cuit,numero,fecha,orden_compra,transportista,bultos
remito,Logistica Andina SA,30-68123456-7,R-0007-00002210,2026-02-18,OC-2026-0142,Expreso Cuyo,14$c$,
 'CSV', '{"cuit":"30-68123456-7","canal":"portal"}'::jsonb, 'REMITO_ENTREGA', 'DEPOSITO_LOGISTICA',
 '{"issuerName":"Logistica Andina SA","documentNumber":"R-0007-00002210","issueDate":"2026-02-18","additionalFields":{"cuit":"30-68123456-7","purchaseOrder":"OC-2026-0142","carrier":"Expreso Cuyo","packages":"14"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P3', 'No urgency or validation issues',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-02-18T08:15:00Z', '2026-02-18T08:15:02Z'),

('a0000000-0000-4000-8000-000000000005', 'seed-0005', 'acme-supplies',
 $c$NOTA DE CREDITO A
Emisor: ACME Supplies SA
CUIT: 30-71234567-9
Numero: 0001-00000087
Fecha: 2026-02-22
Factura relacionada: 0001-00004521
Motivo: devolucion parcial de mercaderia
Subtotal: 15000.00
IVA 21%: 3150.00
Total: 18150.00 ARS$c$,
 'TEXT', '{"cuit":"30-71234567-9","canal":"email"}'::jsonb, 'NOTA_CREDITO', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"ACME Supplies SA","documentNumber":"0001-00000087","issueDate":"2026-02-22","subtotal":15000.00,"tax":3150.00,"total":18150.00,"currency":"ARS","additionalFields":{"cuit":"30-71234567-9","relatedInvoice":"0001-00004521","reason":"devolucion parcial de mercaderia"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P3', 'No urgency or validation issues',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-02-22T11:30:00Z', '2026-02-22T11:30:03Z'),

('a0000000-0000-4000-8000-000000000006', 'seed-0006', 'globex-industrial',
 '{"tipo":"pedido de cotizacion","emisor":"Globex Industrial SA","cuit":"30-70999888-1","numero":"COT-889","fecha":"2026-03-02","items":3,"condicion_pago":"45 dias","referencia_compra":"REQ-2026-031"}',
 'JSON', '{"cuit":"30-70999888-1","canal":"api"}'::jsonb, 'PEDIDO_COTIZACION', 'COMPRAS',
 '{"issuerName":"Globex Industrial SA","documentNumber":"COT-889","issueDate":"2026-03-02","additionalFields":{"cuit":"30-70999888-1","items":"3","paymentTerms":"45 dias","purchaseOrder":"REQ-2026-031"}}'::jsonb,
 '[]'::jsonb, '[]'::jsonb, 'P3', 'No urgency or validation issues',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'CLASSIFIED', 'PENDING_SYNC', '2026-03-02T09:50:00Z', '2026-03-02T09:50:02Z'),

('a0000000-0000-4000-8000-000000000007', 'seed-0007', 'northwind-parts',
 $c$<factura>
  <emisor>Northwind Parts SRL</emisor>
  <cuit>30-70555123-4</cuit>
  <numero>0003-00018902</numero>
  <fecha>2026-03-05</fecha>
  <total>96800.00</total>
  <ordenCompra>OC-2026-0191</ordenCompra>
</factura>$c$,
 'XML', '{"cuit":"30-70555123-4","canal":"edi"}'::jsonb, 'FACTURA_PROVEEDOR', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"Northwind Parts SRL","documentNumber":"0003-00018902","issueDate":"2026-03-05","total":96800.00,"additionalFields":{"cuit":"30-70555123-4","purchaseOrder":"OC-2026-0191"}}'::jsonb,
 '["currency","dueDate"]'::jsonb, '[]'::jsonb, 'P2', 'Validation issues: 2 missing field(s), 0 warning(s)',
 '[{"code":"REQUEST_MISSING_DATA","label":"Solicitar dato faltante al proveedor","requiresApproval":false,"missingParams":["currency","dueDate"]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'NEEDS_REVIEW', 'NOT_SYNCED', '2026-03-05T16:10:00Z', '2026-03-05T16:10:03Z'),

('a0000000-0000-4000-8000-000000000008', 'seed-0008', 'papeleria-central',
 $c$tipo,emisor,cuit,numero,fecha,vencimiento,subtotal,iva,total,moneda,condicion_pago
factura,Papeleria Central SRL,30-67111222-3,0002-00007310,2026-01-28,2026-02-27,45000.00,9450.00,55000.00,ARS,30 dias$c$,
 'CSV', '{"cuit":"30-67111222-3","canal":"portal"}'::jsonb, 'FACTURA_PROVEEDOR', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"Papeleria Central SRL","documentNumber":"0002-00007310","issueDate":"2026-01-28","dueDate":"2026-02-27","subtotal":45000.00,"tax":9450.00,"total":55000.00,"currency":"ARS","additionalFields":{"cuit":"30-67111222-3","paymentTerms":"30 dias"}}'::jsonb,
 '[]'::jsonb, '["Total does not match subtotal + tax"]'::jsonb, 'P0',
 'Overdue by 12 day(s); Validation issues: 0 missing field(s), 1 warning(s)',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'NEEDS_REVIEW', 'NOT_SYNCED', '2026-03-11T14:00:00Z', '2026-03-11T14:00:04Z'),

('a0000000-0000-4000-8000-000000000009', 'seed-0009', 'acme-supplies',
 $c$ORDEN DE COMPRA
Emisor: ACME Supplies SA
Numero: OC-2026-0203
Fecha: 2026-03-09
Condicion de pago: 60 dias
Detalle: 40 cajas de tornillos M8, 12 rollos de cinta industrial$c$,
 'TEXT', '{"canal":"email"}'::jsonb, 'ORDEN_COMPRA_PROVEEDOR', 'COMPRAS',
 '{"issuerName":"ACME Supplies SA","documentNumber":"OC-2026-0203","issueDate":"2026-03-09","additionalFields":{"paymentTerms":"60 dias","items":"40 cajas de tornillos M8, 12 rollos de cinta industrial"}}'::jsonb,
 '["total","currency"]'::jsonb, '[]'::jsonb, 'P2', 'Validation issues: 2 missing field(s), 0 warning(s)',
 '[{"code":"REQUEST_MISSING_DATA","label":"Solicitar dato faltante al proveedor","requiresApproval":false,"missingParams":["total","currency"]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'NEEDS_REVIEW', 'NOT_SYNCED', '2026-03-09T12:25:00Z', '2026-03-09T12:25:03Z'),

('a0000000-0000-4000-8000-000000000010', 'seed-0010', 'globex-industrial',
 '{"tipo":"nota de credito","emisor":"Globex Industrial SA","cuit":"30-70999888-1","numero":"NC-0004-00000312","fecha":"2026-03-12","total":-5000.00,"moneda":"ARS","factura_relacionada":"0004-00001205"}',
 'JSON', '{"cuit":"30-70999888-1","canal":"api"}'::jsonb, 'NOTA_CREDITO', 'FINANZAS_CUENTAS_A_PAGAR',
 '{"issuerName":"Globex Industrial SA","documentNumber":"NC-0004-00000312","issueDate":"2026-03-12","total":-5000.00,"currency":"ARS","additionalFields":{"cuit":"30-70999888-1","relatedInvoice":"0004-00001205"}}'::jsonb,
 '[]'::jsonb, '["Total is negative"]'::jsonb, 'P2', 'Validation issues: 0 missing field(s), 1 warning(s)',
 '[{"code":"MARK_READY_FOR_ERP_SYNC","label":"Marcar listo para sincronización con ERP","requiresApproval":true,"missingParams":[]},{"code":"ROUTE_TO_PURCHASING_REVIEW","label":"Derivar a revisión de Compras","requiresApproval":false,"missingParams":[]}]'::jsonb,
 'NEEDS_REVIEW', 'NOT_SYNCED', '2026-03-12T17:45:00Z', '2026-03-12T17:45:03Z');
