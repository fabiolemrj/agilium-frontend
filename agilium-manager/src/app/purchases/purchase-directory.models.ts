export interface PurchaseListItem {
  purchaseId: string;
  code: string;
  status: number;
  purchasedAt: string | null;
  createdAt: string | null;
  supplierId: string | null;
  supplierName: string | null;
  shiftDate: string | null;
  shiftNumber: string | null;
  invoiceNumber: string | null;
  invoiceSerie: string | null;
  documentType: number;
  totalProducts: number;
  total: number;
  imported: boolean;
  itemsCount: number;
  pendingItemsCount: number;
}

export interface PurchasePage {
  items: PurchaseListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PurchaseFilters {
  status?: number;
}

export interface PurchaseItemDetail {
  itemId: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  description: string;
  unit: string;
  quantity: number;
  relation: number;
  unitPrice: number;
  total: number;
  costPrice: number;
  stockId: string | null;
  stockName: string | null;
  cfop: number;
  ean: string | null;
  ncm: string | null;
  cest: string | null;
  validity: string | null;
  newSalePrice: number;
  productStatus: number | null;
}

export interface PurchaseDetail {
  purchaseId: string;
  code: string;
  status: number;
  purchasedAt: string | null;
  createdAt: string | null;
  supplierId: string | null;
  supplierName: string | null;
  shiftId: string | null;
  shiftDate: string | null;
  shiftNumber: string | null;
  documentType: number;
  invoiceDate: string | null;
  invoiceNumber: string | null;
  invoiceSerie: string | null;
  invoiceKey: string | null;
  cfop: number;
  icmsWithheld: number;
  icms: number;
  ipi: number;
  freight: number;
  insurance: number;
  others: number;
  discount: number;
  exemption: number;
  totalProducts: number;
  total: number;
  observation: string | null;
  imported: boolean;
  manifestStatus: number;
  hasXml: boolean;
  items: PurchaseItemDetail[];
}

export interface PurchaseFiscalInfo {
  purchaseId: string;
  manifestStatus: number;
  hasXml: boolean;
  invoiceKey: string | null;
  invoiceNumber: string | null;
  invoiceSerie: string | null;
  invoiceDate: string | null;
}

export interface PurchaseSupplierOption {
  id: string;
  name: string;
}

export interface PurchaseShiftOption {
  id: string;
  date: string | null;
  number: string | null;
  label: string;
}

export interface PurchaseStockOption {
  id: string;
  description: string;
}

export interface PurchaseUnitOption {
  sigla: string;
  description: string | null;
}

export interface PurchaseLookups {
  suppliers: PurchaseSupplierOption[];
  shifts: PurchaseShiftOption[];
  stocks: PurchaseStockOption[];
  units: PurchaseUnitOption[];
}

export interface PurchaseProductOption {
  id: string;
  code: string;
  name: string;
  relation: number;
  price: number;
}

export interface PurchaseItemRequest {
  productId: string | null;
  description: string;
  unit: string;
  quantity: number;
  relation: number | null;
  unitPrice: number;
  stockId: string | null;
  cfop: number | null;
  ean: string | null;
  ncm: string | null;
  cest: string | null;
  newSalePrice: number | null;
}

export interface PurchaseWriteRequest {
  supplierId: string;
  shiftId: string | null;
  documentType: number;
  purchasedAt: string;
  invoiceDate: string | null;
  invoiceNumber: string | null;
  invoiceSerie: string | null;
  invoiceKey: string | null;
  cfop: number;
  icmsWithheld: number;
  icms: number;
  ipi: number;
  freight: number;
  insurance: number;
  others: number;
  discount: number;
  exemption: number;
  observation: string | null;
  items: PurchaseItemRequest[];
}

export interface PurchasePendingProductsResult {
  id: string;
  linkedItems: number;
}

export interface NFeImportPreviewItem {
  number: number;
  supplierCode: string | null;
  description: string;
  unit: string;
  ean: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  matchedBy: 'ean' | 'supplierCode' | null;
  relation: number;
  costPrice: number;
}

export interface NFeImportPreviewSupplier {
  id: string;
  name: string | null;
  document: string;
}

export interface NFeImportPreview {
  accessKey: string;
  number: string;
  series: string;
  model: string | null;
  issuedAt: string | null;
  supplierDocument: string;
  supplierName: string;
  supplierTradeName: string | null;
  supplier: NFeImportPreviewSupplier | null;
  recipientDocument: string | null;
  recipientName: string | null;
  companyDocumentMatches: boolean;
  duplicatePurchaseId: string | null;
  duplicatePurchaseCode: string | null;
  totalProducts: number;
  total: number;
  itemsCount: number;
  matchedItemsCount: number;
  pendingItemsCount: number;
  items: NFeImportPreviewItem[];
}

export interface NFeImportRequest {
  xml: string;
  createSupplier: boolean;
  acceptForeignCompany: boolean;
}

export const PURCHASE_MANIFEST_NONE = 0;
export const PURCHASE_MANIFEST_ACCEPTED = 1;
export const PURCHASE_MANIFEST_REJECTED = 2;
export const PURCHASE_MANIFEST_TAG = 'TAG:2070';

export type PurchaseRecordKind = 'items' | 'fiscal';

export const PURCHASE_STATUS_OPEN = 1;
export const PURCHASE_STATUS_REALIZED = 2;
export const PURCHASE_STATUS_CANCELLED = 3;

export const PURCHASE_STATUSES: readonly { value: number; label: string }[] = [
  { value: PURCHASE_STATUS_OPEN, label: 'Aberta' },
  { value: PURCHASE_STATUS_REALIZED, label: 'Efetivada' },
  { value: PURCHASE_STATUS_CANCELLED, label: 'Cancelada' },
];

export const PURCHASE_DOCUMENT_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'NFe' },
  { value: 2, label: 'NFCe' },
  { value: 3, label: 'NFSe' },
  { value: 4, label: 'Cupom Fiscal' },
  { value: 5, label: 'Recibo' },
  { value: 6, label: 'Nota Fiscal Papel' },
  { value: 7, label: 'Outros' },
];

export const PURCHASE_MANIFEST_STATUSES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Não manifestada' },
  { value: 1, label: 'Com aceite' },
  { value: 2, label: 'Sem aceite' },
];

export const PURCHASE_PRODUCT_STATUS_ACTIVE = 1;
export const PURCHASE_PRODUCT_STATUS_PENDING = 2;

export const PURCHASE_DEFAULT_CFOP = 1102;
export const PURCHASE_DESCRIPTION_MAX_LENGTH = 100;
export const PURCHASE_UNIT_MAX_LENGTH = 5;
export const PURCHASE_OBSERVATION_MAX_LENGTH = 500;
export const PURCHASE_EAN_MAX_LENGTH = 50;
export const PURCHASE_NCM_MAX_LENGTH = 20;
export const PURCHASE_CEST_MAX_LENGTH = 20;
export const PURCHASE_INVOICE_NUMBER_MAX_LENGTH = 30;
export const PURCHASE_INVOICE_SERIE_MAX_LENGTH = 30;
export const PURCHASE_INVOICE_KEY_MAX_LENGTH = 50;

export function purchaseStatusLabel(status: number): string {
  return PURCHASE_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function purchaseDocumentTypeLabel(documentType: number): string {
  return (
    PURCHASE_DOCUMENT_TYPES.find((item) => item.value === documentType)?.label ?? 'Indefinido'
  );
}

export function purchaseManifestStatusLabel(manifestStatus: number): string {
  return (
    PURCHASE_MANIFEST_STATUSES.find((item) => item.value === manifestStatus)?.label ??
    'Indefinido'
  );
}
