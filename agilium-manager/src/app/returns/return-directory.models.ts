export interface ReturnListItem {
  returnId: string;
  code: string;
  status: number;
  createdAt: string | null;
  total: number;
  observation: string | null;
  saleId: string | null;
  saleNumber: string | null;
  saleAt: string | null;
  cashierNumber: string | null;
  clientName: string | null;
  reasonName: string | null;
  voucherId: string | null;
  voucherCode: string | null;
}

export interface ReturnPage {
  items: ReturnListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ReturnFilters {
  status?: number;
}

export interface ReturnItem {
  id: string;
  saleItemId: string;
  saleSequence: number;
  productCode: string;
  productName: string;
  quantity: number;
  value: number;
}

export interface ReturnSaleItem {
  saleItemId: string;
  sequence: number;
  productCode: string;
  productName: string;
  soldQuantity: number;
  soldTotal: number;
  status: number;
  returnedQuantity: number;
  returnedValue: number;
  selected: boolean;
}

export interface ReturnDetail {
  returnId: string;
  code: string;
  status: number;
  createdAt: string | null;
  total: number;
  observation: string | null;
  saleId: string | null;
  saleNumber: string | null;
  saleAt: string | null;
  cashierNumber: string | null;
  clientId: string | null;
  clientName: string | null;
  reasonId: string | null;
  reasonName: string | null;
  voucherId: string | null;
  voucherCode: string | null;
  items: ReturnItem[];
  saleItems: ReturnSaleItem[];
}

export interface ReturnReason {
  id: string;
  name: string;
}

export interface ReturnSaleOption {
  id: string;
  number: string | null;
  cashierNumber: string | null;
  occurredAt: string | null;
  total: number;
  clientId: string | null;
  clientName: string | null;
}

export interface ReturnLookups {
  reasons: ReturnReason[];
  sales: ReturnSaleOption[];
}

export interface ReturnSaleItems {
  sale: ReturnSaleOption;
  items: ReturnSaleItem[];
}

export interface ReturnVoucher {
  id: string;
  code: string | null;
  barcode: string | null;
  type: number;
  status: number;
  value: number;
  createdAt: string | null;
}

export interface ReturnVoucherInfo {
  generated: boolean;
  voucher: ReturnVoucher | null;
}

export interface ReturnItemRequest {
  saleItemId: string;
  quantity: number;
  value: number;
}

export interface ReturnWriteRequest {
  saleId: string;
  reasonId: string;
  observation: string | null;
  items: ReturnItemRequest[];
}

export interface ReturnVoucherResult {
  id: string;
  code: string | null;
  barcode: string | null;
  value: number;
}

export type ReturnRecordKind = 'items' | 'sale-items' | 'voucher';

export const RETURN_OBSERVATION_MAX_LENGTH = 200;

export const RETURN_STATUS_OPEN = 1;
export const RETURN_STATUS_REALIZED = 2;
export const RETURN_STATUS_CANCELLED = 0;

export const RETURN_STATUSES: readonly { value: number; label: string }[] = [
  { value: RETURN_STATUS_OPEN, label: 'Aberta' },
  { value: RETURN_STATUS_REALIZED, label: 'Realizada' },
  { value: RETURN_STATUS_CANCELLED, label: 'Cancelada' },
];

export function returnStatusLabel(status: number): string {
  return RETURN_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function returnSaleItemStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 2:
      return 'Devolvido';
    case 0:
      return 'Cancelado';
    default:
      return 'Indefinido';
  }
}

export function returnVoucherTypeLabel(type: number): string {
  switch (type) {
    case 1:
      return 'Vale Troca';
    case 2:
      return 'Vale Presente';
    case 3:
      return 'Vale Promocional';
    default:
      return 'Indefinido';
  }
}

export function returnVoucherStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 2:
      return 'Utilizado';
    case 0:
      return 'Cancelado';
    default:
      return 'Indefinido';
  }
}
