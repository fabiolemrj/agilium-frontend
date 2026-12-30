export interface ProductListItem {
  productId: string;
  code: string;
  name: string;
  classification: string;
  type: number;
  purchaseUnit: string | null;
  saleUnit: string | null;
  price: number;
  minQuantity: number;
  status: number;
  ncm: string | null;
  cest: string | null;
  groupName: string | null;
  subGroupName: string | null;
  departmentName: string | null;
  brandName: string | null;
  volume: string | null;
}

export interface ProductPage {
  items: ProductListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ProductFilters {
  status?: number;
  groupId?: string;
}

export interface ProductDetail {
  productId: string;
  code: string;
  name: string;
  classification: string;
  type: number;
  purchaseUnit: string | null;
  saleUnit: string | null;
  relation: number;
  price: number;
  minQuantity: number;
  ncm: string | null;
  cest: string | null;
  sefaz: string | null;
  anp: string | null;
  serviceCode: string | null;
  volume: string | null;
  status: number;
  stockReturns: number;
  scale: number;
  groupId: string | null;
  subGroupId: string | null;
  departmentId: string | null;
  brandId: string | null;
  groupName: string | null;
  subGroupName: string | null;
  departmentName: string | null;
  brandName: string | null;
  ibptFederal: number;
  ibptState: number;
  ibptMunicipal: number;
  ibptImported: number;
  lastPurchasePrice: number;
  averageCost: number;
  barcodes: string[];
  icmsCst: string | null;
  icmsRate: number;
  icmsReduction: number;
  icmsStRate: number;
  icmsStMva: number;
  icmsStReduction: number;
  ipiCst: string | null;
  ipiRate: number;
  pisCst: string | null;
  pisRate: number;
  cofinsCst: string | null;
  cofinsRate: number;
  nuCfop: number | null;
  storageOrigin: number | null;
}

export interface ProductWriteRequest {
  name: string;
  classification: string;
  type: number;
  purchaseUnit: string | null;
  saleUnit: string | null;
  relation: number;
  price: number;
  minQuantity: number;
  ncm: string | null;
  cest: string | null;
  sefaz: string | null;
  anp: string | null;
  serviceCode: string | null;
  volume: string | null;
  status: number;
  stockReturns: number;
  scale: number;
  groupId: string | null;
  subGroupId: string | null;
  departmentId: string | null;
  brandId: string | null;
  ibptFederal: number;
  ibptState: number;
  ibptMunicipal: number;
  ibptImported: number;
  icmsCst: string | null;
  icmsRate: number;
  icmsReduction: number;
  icmsStRate: number;
  icmsStMva: number;
  icmsStReduction: number;
  ipiCst: string | null;
  ipiRate: number;
  pisCst: string | null;
  pisRate: number;
  cofinsCst: string | null;
  cofinsRate: number;
  averageCost: number;
  nuCfop: number | null;
  storageOrigin: number | null;
}

export interface ProductUnit {
  sigla: string;
  description: string;
}

export interface ProductTaxCode {
  code: string;
  description: string;
}

export interface ProductReference {
  id: string;
  name: string;
}

export interface ProductSubGroupReference {
  id: string;
  groupId: string;
  name: string;
}

export interface ProductCfop {
  code: number;
  description: string;
}

export interface ProductLookups {
  units: ProductUnit[];
  taxRegime: number | null;
  cst: ProductTaxCode[];
  csosn: ProductTaxCode[];
  groups: ProductReference[];
  subGroups: ProductSubGroupReference[];
  departments: ProductReference[];
  brands: ProductReference[];
  cfopSales: ProductCfop[];
}

export interface ProductBarcode {
  id: string;
  code: string;
}

export interface ProductPhoto {
  id: string;
  description: string | null;
  createdAt: string | null;
}

export interface ProductPhotoWriteRequest {
  description?: string | null;
  contentBase64?: string;
}

export interface ProductStockMovement {
  id: string;
  movedAt: string | null;
  userName: string | null;
  type: number;
  description: string | null;
  quantity: number;
  stockName: string | null;
}

export interface ProductPriceHistoryEntry {
  id: string;
  userName: string | null;
  newPrice: number;
  oldPrice: number;
  changedAt: string | null;
}

export interface ProductClientPrice {
  id: string;
  clientId: string;
  clientName: string | null;
  differenceType: number;
  valueType: number;
  value: number;
  userName: string | null;
  createdAt: string | null;
}

export interface ProductClientPriceLookup {
  id: string;
  name: string;
}

export interface ProductClientPriceWriteRequest {
  clientId: string;
  differenceType: number;
  valueType: number;
  value: number;
}

export const PRODUCT_CLIENT_PRICE_DIFFERENCES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Desconto' },
  { value: 2, label: 'Acréscimo' },
];

export const PRODUCT_CLIENT_PRICE_VALUE_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Percentual' },
  { value: 2, label: 'Valor' },
];

export const PRODUCT_BARCODE_MAX_LENGTH = 50;
export const PRODUCT_PHOTO_MAX_DESCRIPTION_LENGTH = 255;
export const PRODUCT_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export const COMPANY_TAX_REGIME_NORMAL = 3;

export const PRODUCT_STORAGE_ORIGINS: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Nacional' },
  { value: 1, label: 'Estrangeira Importação Direta' },
  { value: 2, label: 'Estrangeira Adquirida Brasil' },
];

export type ProductStatus = 0 | 1 | 2;

export const PRODUCT_CLASSIFICATIONS: readonly { value: string; label: string }[] = [
  { value: '1', label: 'Simples' },
  { value: '2', label: 'Composto' },
  { value: '3', label: 'Combo' },
  { value: '4', label: 'Insumo' },
];

export const PRODUCT_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Combustível' },
  { value: 2, label: 'Mercadoria' },
  { value: 3, label: 'Serviço' },
];

export const PRODUCT_STATUSES: readonly { value: ProductStatus; label: string }[] = [
  { value: 0, label: 'Inativo' },
  { value: 1, label: 'Ativo' },
  { value: 2, label: 'Pendente' },
];

export function productStatusLabel(status: number): string {
  return PRODUCT_STATUSES.find((item) => item.value === status)?.label ?? '—';
}

export function productClassificationLabel(classification: string): string {
  return (
    PRODUCT_CLASSIFICATIONS.find((item) => item.value === classification)?.label ??
    classification
  );
}

export function productTypeLabel(type: number): string {
  return PRODUCT_TYPES.find((item) => item.value === type)?.label ?? '—';
}

export function productStockMovementTypeLabel(type: number): string {
  switch (type) {
    case 1:
      return 'Entrada';
    case 2:
      return 'Saída';
    case 3:
      return 'Transferência';
    default:
      return 'Indefinido';
  }
}

export function productClientPriceDifferenceLabel(differenceType: number): string {
  switch (differenceType) {
    case 1:
      return 'Desconto';
    case 2:
      return 'Acréscimo';
    default:
      return 'Indefinido';
  }
}

export function productClientPriceValueTypeLabel(valueType: number): string {
  switch (valueType) {
    case 1:
      return 'Percentual';
    case 2:
      return 'Valor';
    default:
      return 'Indefinido';
  }
}

export function productClientPriceCharge(
  price: number,
  differenceType: number,
  valueType: number,
  value: number,
): number | null {
  if (differenceType === 1 && valueType === 1) {
    return price - price * (value / 100);
  }

  if (differenceType === 1 && valueType === 2) {
    return price - value;
  }

  if (differenceType === 2 && valueType === 1) {
    return price + price * (value / 100);
  }

  if (differenceType === 2 && valueType === 2) {
    return price + value;
  }

  return null;
}
