export const SALE_STATUS_CANCELLED = 0;
export const SALE_STATUS_ACTIVE = 1;

export const SALE_REGISTER_OPEN = 1;

export const SALE_CANCEL_TAG = 'TAG:2160';
export const SALE_RECEIPT_TAG = 'TAG:2163';

export const SALE_CANCEL_REASON_MIN = 15;
export const SALE_CANCEL_REASON_MAX = 500;
export const SALE_ITEM_PAGE_SIZE = 50;

export interface SaleListItem {
  id: string;
  number: number;
  soldAt: string | null;
  customerName: string | null;
  customerDocument: string | null;
  operatorName: string | null;
  pointOfSaleName: string | null;
  registerNumber: number | null;
  registerStatus: number;
  turnNumber: number | null;
  turnDate: string | null;
  status: number;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  returned: number;
  netTotal: number;
  fiscalNumber: number | null;
  fiscalSeries: string | null;
  fiscalDocumentType: number;
  emissionStatus: number;
  accessKey: string | null;
  origin: number;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface SalePage {
  items: SaleListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SaleFilters {
  status?: number;
  emission?: number;
  documentType?: number;
  from?: string;
  to?: string;
}

export interface SaleDetail {
  id: string;
  number: number;
  soldAt: string | null;
  status: number;
  customerId: string | null;
  customerName: string | null;
  customerDocument: string | null;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  returned: number;
  netTotal: number;
  ibptFederal: number;
  ibptState: number;
  ibptMunicipal: number;
  ibptImported: number;
  complementaryInfo: string | null;
  origin: number;
  fiscalDocumentType: number;
  emissionStatus: number;
  fiscalNumber: number | null;
  fiscalSeries: string | null;
  accessKey: string | null;
  registerNumber: number | null;
  registerStatus: number;
  registerOpenedAt: string | null;
  registerClosedAt: string | null;
  registerOpenedAmount: number | null;
  registerClosedAmount: number | null;
  operatorName: string | null;
  pointOfSaleName: string | null;
  turnNumber: number | null;
  turnDate: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface SaleItem {
  id: string;
  sequence: number;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  unitPrice: number;
  quantity: number;
  itemAmount: number;
  increase: number;
  discount: number;
  total: number;
  averageCost: number | null;
  status: number;
}

export interface SaleItemPage {
  items: SaleItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SalePayment {
  id: string;
  currencyId: string | null;
  currencyName: string | null;
  voucherId: string | null;
  voucherCode: string | null;
  paid: number;
  change: number;
  installments: number | null;
  nsu: string | null;
}

export interface SaleFiscalInfo {
  documentType: number | null;
  fiscalStatus: number | null;
  issuedAt: string | null;
  fiscalNumber: number | null;
  fiscalSeries: string | null;
  accessKey: string | null;
  hasXml: boolean;
}

export interface SaleReceipt {
  text: string | null;
}

export const SALE_EMISSION_STATUSES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Não Emitido' },
  { value: 1, label: 'Emitido' },
  { value: 2, label: 'Contingência' },
  { value: 3, label: 'Cancelada' },
];

export const SALE_DOCUMENT_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'NFC-e' },
  { value: 2, label: 'NF-e' },
];

export const SALE_REGISTER_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Aberto' },
  { value: 0, label: 'Fechado' },
];

export const SALE_ITEM_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Cancelado' },
  { value: 2, label: 'Devolvido' },
];

export const SALE_ORIGINS: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Direta' },
  { value: 2, label: 'Pedido' },
  { value: 3, label: 'Site Mercado' },
  { value: 4, label: 'Mesa' },
  { value: 5, label: 'Comanda Eletrônica' },
  { value: 6, label: 'Ifood' },
  { value: 7, label: 'Zé Delivery' },
];

export function saleStatusLabel(status: number): string {
  return status === SALE_STATUS_ACTIVE ? 'Ativa' : 'Cancelada';
}

export function saleEmissionLabel(status: number): string {
  return SALE_EMISSION_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function saleDocumentTypeLabel(type: number): string {
  return SALE_DOCUMENT_TYPES.find((item) => item.value === type)?.label ?? 'Indefinido';
}

export function saleRegisterStatusLabel(status: number): string {
  return SALE_REGISTER_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function saleItemStatusLabel(status: number): string {
  return SALE_ITEM_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function saleOriginLabel(origin: number): string {
  return SALE_ORIGINS.find((item) => item.value === origin)?.label ?? 'Indefinida';
}

export function saleFiscalStatusLabel(status: number | null): string {
  switch (status) {
    case 1:
      return 'Emitido';
    case 2:
      return 'Contingência';
    case 3:
      return 'Cancelado';
    default:
      return '—';
  }
}
