export const VOUCHER_TYPE_EXCHANGE = 1;
export const VOUCHER_TYPE_GIFT = 2;
export const VOUCHER_TYPE_PROMOTIONAL = 3;

export const VOUCHER_STATUS_CANCELLED = 0;
export const VOUCHER_STATUS_ACTIVE = 1;
export const VOUCHER_STATUS_USED = 2;

export const VOUCHER_CREATE_TAG = 'TAG:2199';
export const VOUCHER_CANCEL_TAG = 'TAG:2200';
export const VOUCHER_UPDATE_TAG = 'TAG:2202';
export const VOUCHER_PRINT_TAG = 'TAG:2204';

export const VOUCHER_CODE_MAX_LENGTH = 6;
export const VOUCHER_VALUE_MAX = 99_999_999.99;
export const VOUCHER_CLIENT_OPTION_LIMIT = 200;
export const VOUCHER_DEFAULT_TYPE = VOUCHER_TYPE_PROMOTIONAL;

export interface VoucherListItem {
  voucherId: string;
  code: string;
  occurredAt: string | null;
  clientId: string | null;
  clientName: string | null;
  type: number;
  value: number;
  status: number;
  barcode: string | null;
}

export interface VoucherPage {
  items: VoucherListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface VoucherFilters {
  status?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface VoucherDetail {
  voucherId: string;
  code: string;
  occurredAt: string | null;
  clientId: string | null;
  clientName: string | null;
  type: number;
  value: number;
  status: number;
  barcode: string | null;
}

export interface VoucherClientOption {
  clientId: string;
  name: string;
}

export interface VoucherCoupon {
  voucherId: string;
  code: string;
  type: number;
  status: number;
  value: number;
  barcode: string | null;
  occurredAt: string | null;
  clientName: string | null;
  clientDocument: string | null;
  companyName: string | null;
  companyDocument: string | null;
}

export interface VoucherWriteRequest {
  clientId: string | null;
  code: string | null;
  type: number | null;
  value: number;
}

export interface VoucherWriteResponse {
  id: string;
  code?: string | null;
  barcode?: string | null;
}

export const VOUCHER_TYPES: readonly { value: number; label: string }[] = [
  { value: VOUCHER_TYPE_EXCHANGE, label: 'Vale Troca' },
  { value: VOUCHER_TYPE_GIFT, label: 'Vale Presente' },
  { value: VOUCHER_TYPE_PROMOTIONAL, label: 'Vale Promocional' },
];

export const VOUCHER_STATUSES: readonly { value: number; label: string }[] = [
  { value: VOUCHER_STATUS_ACTIVE, label: 'Ativo' },
  { value: VOUCHER_STATUS_USED, label: 'Utilizado' },
  { value: VOUCHER_STATUS_CANCELLED, label: 'Cancelado' },
];

export function voucherTypeLabel(type: number): string {
  return VOUCHER_TYPES.find((item) => item.value === type)?.label ?? 'Indefinido';
}

export function voucherStatusLabel(status: number): string {
  return VOUCHER_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}
