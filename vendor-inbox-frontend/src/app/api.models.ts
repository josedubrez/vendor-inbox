export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type ProcessingStatus = 'RECEIVED' | 'CLASSIFIED' | 'NEEDS_REVIEW';
export type ContentFormat = 'TEXT' | 'JSON' | 'XML' | 'CSV';
export type SyncStatus = 'NOT_SYNCED' | 'PENDING_SYNC';

export interface ExtractedFields {
  issuerName: string | null;
  documentNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  currency: string | null;
  additionalFields: Record<string, string> | null;
}

export interface SuggestedAction {
  code: string;
  label: string;
  requiresApproval: boolean;
  missingParams: string[];
}

export interface ProcessingResult {
  docType: string | null;
  area: string | null;
  extractedFields: ExtractedFields | null;
  missingFields: string[];
  validationWarnings: string[];
  priority: Priority | null;
  priorityReason: string | null;
  suggestedActions: SuggestedAction[];
  processingStatus: ProcessingStatus;
  syncStatus: SyncStatus;
  error: string | null;
}

export interface DocumentSummary {
  id: string;
  vendorId: string;
  documentNumber: string | null;
  docType: string | null;
  area: string | null;
  priority: Priority | null;
  processingStatus: ProcessingStatus;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface DocumentDetail {
  id: string;
  vendorId: string;
  content: string;
  format: ContentFormat;
  metadata: Record<string, string>;
  createdAt: string;
  result: ProcessingResult;
}

export interface SubmitRequest {
  vendorId: string;
  docType?: string | null;
  documentNumber?: string | null;
  content: string;
  format?: ContentFormat | null;
  metadata?: Record<string, string>;
}

export interface SubmitResponse {
  id: string;
  duplicate: boolean;
  format: ContentFormat;
  processingStatus: ProcessingStatus;
  syncStatus: SyncStatus;
  result: ProcessingResult | null;
}

export type Role = 'ADMIN' | 'ANALYST' | 'VIEWER';

export interface AuthUser {
  email: string;
  displayName: string;
  role: Role;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUser;
}
