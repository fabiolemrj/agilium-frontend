export const SALE_TAG = 'TAG:2143';
export const SALE_CANCEL_TAG = 'TAG:2144';
export const SALE_CANCEL_ITEM_TAG = 'TAG:2147';
export const SALE_INCREASE_TAG = 'TAG:2148';
export const SALE_DISCOUNT_TAG = 'TAG:2149';

export const SALE_VIEW_TAGS = ['TAG:2143', 'TAG:2144'] as const;

export const SALE_ACTIVE_STATUS = 1;
export const SALE_CANCELLED_STATUS = 0;

export const CURRENCY_TYPE_CREDIT_CARD = 3;
export const CURRENCY_TYPE_DEBIT_CARD = 4;
export const CURRENCY_TYPE_VOUCHER = 10;
export const CURRENCY_TYPE_OTHER = 99;
export const VOUCHER_STATUS_ACTIVE = 1;

export const PRODUCT_TYPE_COMBO = '3';
export const PRODUCT_TYPE_COMPOSITE = '2';

export const MINIMUM_CANCEL_REASON_LENGTH = 15;
export const MAXIMUM_CANCEL_REASON_LENGTH = 500;
export const MAXIMUM_CUSTOMER_DOCUMENT_LENGTH = 20;
export const MAXIMUM_OBSERVATIONS_LENGTH = 500;
export const MAXIMUM_NSU_LENGTH = 20;
export const MAXIMUM_INSTALLMENTS = 99;
export const MAXIMUM_SEARCH_QUERY_LENGTH = 50;
export const MAXIMUM_VOUCHER_CODE_LENGTH = 50;
export const MAXIMUM_QUANTITY = 999999.999;
export const MAXIMUM_AMOUNT = 9999999999.99;

export interface SaleProductComponent {
  productId: string;
  code: string;
  name: string;
  productType: string;
  unit: string;
  quantity: number;
  price: number;
  averageCost: number;
}

export interface SaleProduct {
  productId: string;
  code: string;
  name: string;
  productType: string;
  typeLabel: string;
  unit: string;
  price: number;
  averageCost: number;
  stockQuantity: number;
  components: SaleProductComponent[];
}

export interface SaleCustomer {
  customerId: string;
  code: string;
  name: string;
  document: string | null;
}

export interface SaleVoucher {
  voucherId: string;
  code: string;
  barcode: string;
  type: number;
  status: number;
  value: number;
}

export interface SaleCurrency {
  currencyId: string;
  code: string;
  name: string;
  type: number;
  allowsChange: boolean;
  shortcut?: string | null;
  buttonColor?: string;
  fontColor?: string;
}

export const DEFAULT_BUTTON_COLOR = '#f0f0f0';
export const DEFAULT_FONT_COLOR = '#000000';

export function currencyButtonColor(currency: SaleCurrency): string {
  return currency.buttonColor?.trim() ? currency.buttonColor : DEFAULT_BUTTON_COLOR;
}

export function currencyFontColor(currency: SaleCurrency): string {
  return currency.fontColor?.trim() ? currency.fontColor : DEFAULT_FONT_COLOR;
}

export interface SaleLookups {
  currencies: SaleCurrency[];
  negativeStockAllowed: boolean;
  fiscalEmissionRequired: boolean;
}

export interface SaleDetailItem {
  itemId: string;
  productId: string;
  productCode: string;
  productName: string;
  sequence: number;
  unitPrice: number;
  quantity: number;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  status: number;
}

export interface SaleDetailPayment {
  paymentId: string;
  currencyId: string;
  currencyName: string;
  currencyType: number;
  voucherId: string | null;
  amount: number;
  change: number;
  nsu: string | null;
  installments: number;
}

export interface SaleDetail {
  saleId: string;
  number: number;
  cashId: string;
  cashNumber: number;
  soldAt: string | null;
  customerId: string | null;
  customerName: string | null;
  customerDocument: string | null;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  status: number;
  emissionStatus: number;
  fiscalDocType: number;
  observations: string | null;
  items: SaleDetailItem[];
  payments: SaleDetailPayment[];
}

export interface SaleItemRequest {
  productId: string;
  quantity: number;
}

export interface SalePaymentRequest {
  currencyId: string;
  amount?: number;
  nsu?: string;
  installments?: number;
  voucherId?: string;
}

export interface CompleteSaleRequest {
  customerId?: string;
  customerDocument?: string;
  observations?: string;
  increase: number;
  discount: number;
  mirror?: string;
  machineName?: string;
  items: SaleItemRequest[];
  payments: SalePaymentRequest[];
}

export interface CompleteSaleResponse {
  saleId: string;
  number: number;
  total: number;
  change: number;
}

export interface CancelSaleResponse {
  saleId: string;
  number: number;
  status: string;
}

export interface SaleCartLine {
  key: number;
  productId: string;
  code: string;
  name: string;
  unit: string;
  productType: string;
  unitPrice: number;
  quantity: number;
  components: SaleProductComponent[];
}

export interface SalePaymentLine {
  key: number;
  currencyId: string;
  currencyName: string;
  currencyType: number;
  allowsChange: boolean;
  amount: number;
  nsu?: string;
  installments: number;
  voucherId?: string;
  voucherCode?: string;
}

export function currencyUsesNsu(type: number): boolean {
  return type === CURRENCY_TYPE_CREDIT_CARD || type === CURRENCY_TYPE_DEBIT_CARD;
}

export function currencyUsesVoucher(type: number): boolean {
  return type === CURRENCY_TYPE_VOUCHER || type === CURRENCY_TYPE_OTHER;
}

export function currencyUsesInstallments(type: number): boolean {
  return type === CURRENCY_TYPE_CREDIT_CARD;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQuantity(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function lineUnitPrice(product: SaleProduct): number {
  if (
    (product.productType === PRODUCT_TYPE_COMBO || product.productType === PRODUCT_TYPE_COMPOSITE)
    && product.components.length > 0
  ) {
    return roundMoney(
      product.components.reduce((total, component) => total + component.price * component.quantity, 0),
    );
  }

  return roundMoney(product.price);
}

export function parseDecimalInput(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, '');
  if (trimmed.length === 0) {
    return null;
  }

  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return roundMoney(parsed);
}

export function formatMoney(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatQuantity(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}
