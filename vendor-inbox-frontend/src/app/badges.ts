export type Tone = 'success' | 'neutral' | 'warning' | 'danger';

export interface Badge {
  label: string;
  tone: Tone;
}

export const NO_DATA = 'Sin dato';

const DOC_TYPES: Record<string, string> = {
  FACTURA_PROVEEDOR: 'Factura de proveedor',
  ORDEN_COMPRA_PROVEEDOR: 'Orden de compra',
  REMITO_ENTREGA: 'Remito de entrega',
  NOTA_CREDITO: 'Nota de crédito',
  PEDIDO_COTIZACION: 'Pedido de cotización',
};

const AREAS: Record<string, string> = {
  COMPRAS: 'Compras',
  FINANZAS_CUENTAS_A_PAGAR: 'Finanzas y cuentas a pagar',
  DEPOSITO_LOGISTICA: 'Depósito y logística',
};

const PRIORITY_TONES: Record<string, Tone> = {
  P0: 'danger',
  P1: 'warning',
  P2: 'neutral',
  P3: 'success',
};

const PROCESSING: Record<string, Badge> = {
  CLASSIFIED: { label: 'Clasificado', tone: 'success' },
  NEEDS_REVIEW: { label: 'En revisión', tone: 'warning' },
  RECEIVED: { label: 'Recibido', tone: 'neutral' },
};

const SYNC: Record<string, Badge> = {
  PENDING_SYNC: { label: 'Pendiente de sync', tone: 'warning' },
  NOT_SYNCED: { label: 'Sin sincronizar', tone: 'neutral' },
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  ANALYST: 'Analista',
  VIEWER: 'Lector',
};

export function docTypeLabel(value: string | null): string {
  return value ? (DOC_TYPES[value] ?? value) : NO_DATA;
}

export function areaLabel(value: string | null): string {
  return value ? (AREAS[value] ?? value) : NO_DATA;
}

export function priorityBadge(value: string | null): Badge {
  return value ? { label: value, tone: PRIORITY_TONES[value] ?? 'neutral' } : { label: 'Sin prioridad', tone: 'neutral' };
}

export function processingBadge(value: string): Badge {
  return PROCESSING[value] ?? { label: value, tone: 'neutral' };
}

export function syncBadge(value: string): Badge {
  return SYNC[value] ?? { label: value, tone: 'neutral' };
}

export function orNoData(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === '' ? NO_DATA : String(value);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return NO_DATA;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatAmount(value: number | null, currency: string | null): string {
  if (value === null || value === undefined) {
    return NO_DATA;
  }
  const amount = value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${amount} ${currency}` : amount;
}
