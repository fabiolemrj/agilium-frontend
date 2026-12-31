export type AuditLogTab = 'system' | 'errors';

export interface AuditLogFilter {
  search: string;
  user: string;
  from: string;
  to: string;
}

export interface AuditLogItem {
  id: number;
  userName: string | null;
  description: string | null;
  screen: string | null;
  control: string | null;
  machine: string | null;
  logDate: string | null;
  logTime: string | null;
  hasSql: boolean;
}

export interface AuditLogPage {
  items: AuditLogItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AuditLogDetail {
  id: number;
  userName: string | null;
  description: string | null;
  screen: string | null;
  control: string | null;
  machine: string | null;
  logDate: string | null;
  logTime: string | null;
  sql: string | null;
  operatingSystem: string | null;
}

export interface AuditErrorItem {
  id: number;
  userName: string | null;
  error: string | null;
  kind: string | null;
  screen: string | null;
  control: string | null;
  machine: string | null;
  logDate: string | null;
  logTime: string | null;
  hasSql: boolean;
}

export interface AuditErrorPage {
  items: AuditErrorItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AuditErrorDetail {
  id: number;
  userName: string | null;
  error: string | null;
  kind: string | null;
  screen: string | null;
  control: string | null;
  machine: string | null;
  logDate: string | null;
  logTime: string | null;
  sql: string | null;
}

export interface AuditLogClearResult {
  cutoffDate: string;
  exported: number;
  deleted: number;
  fileName: string;
  content: string;
}

export const AUDIT_LOG_VIEW_TAG = 'TAG:1011';
export const AUDIT_LOG_CLEAR_TAG = 'TAG:1013';
export const AUDIT_LOG_EXPORT_TAG = 'TAG:1017';
export const AUDIT_LOG_PAGE_SIZE = 20;
export const AUDIT_LOG_SEARCH_MAX_LENGTH = 100;
export const AUDIT_LOG_USER_MAX_LENGTH = 50;

export function formatAuditDate(value: string | null): string {
  if (!value) {
    return '—';
  }

  const parts = value.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

export function formatAuditDateTime(date: string | null, time: string | null): string {
  const formattedDate = formatAuditDate(date);
  const formattedTime = time?.trim() ?? '';
  return formattedTime.length > 0 ? `${formattedDate} ${formattedTime}` : formattedDate;
}
