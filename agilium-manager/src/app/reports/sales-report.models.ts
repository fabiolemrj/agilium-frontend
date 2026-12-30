export const SALES_REPORT_DETAILED_TAG = 'TAG:2188';
export const SALES_REPORT_SIMPLIFIED_TAG = 'TAG:2189';

export const SALES_REPORT_PAGE_SIZE = 50;

export const SALES_REPORT_STATUS_ACTIVE = 1;
export const SALES_REPORT_STATUS_CANCELLED = 0;

export interface SalesReportSummary {
  count: number;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  returned: number;
  netTotal: number;
}

export interface SalesReportCurrencyTotal {
  currencyName: string;
  total: number;
}

export interface SalesReportSaleItem {
  sequence: number;
  productName: string | null;
  unitPrice: number;
  quantity: number;
  total: number;
  status: number;
}

export interface SalesReportPayment {
  currencyName: string | null;
  amount: number;
}

export interface SalesReportSale {
  saleId: string;
  number: number;
  soldAt: string | null;
  status: number;
  amount: number;
  increase: number;
  discount: number;
  total: number;
  returned: number;
  netTotal: number;
  registerNumber: number | null;
  operatorName: string | null;
  pointOfSaleName: string | null;
  customerName: string | null;
  customerDocument: string | null;
  turnNumber: number | null;
  turnDate: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  items: SalesReportSaleItem[];
  payments: SalesReportPayment[];
}

export interface SalesReportResult {
  dateFrom: string;
  dateTo: string;
  companyName: string | null;
  summary: SalesReportSummary;
  currencies: SalesReportCurrencyTotal[];
  items: SalesReportSale[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SalesReportEmployeeOption {
  employeeId: string;
  name: string;
}

export interface SalesReportLookups {
  employees: SalesReportEmployeeOption[];
}

export interface SalesReportFilters {
  dateFrom: string;
  dateTo: string;
  employeeId?: string;
  turnNumber?: number;
  statuses?: number[];
}

export const SALES_REPORT_STATUSES: readonly { value: number; label: string }[] = [
  { value: SALES_REPORT_STATUS_ACTIVE, label: 'Ativa' },
  { value: SALES_REPORT_STATUS_CANCELLED, label: 'Cancelada' },
];

export function salesReportStatusLabel(status: number): string {
  return SALES_REPORT_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function salesReportItemStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Cancelado';
    case 2:
      return 'Devolvido';
    default:
      return 'Indefinido';
  }
}

export function salesReportPeriodDefaults(now = new Date()): { dateFrom: string; dateTo: string } {
  const pad = (part: number) => String(part).padStart(2, '0');
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  return {
    dateFrom: `${year}-${month}-01`,
    dateTo: `${year}-${month}-${day}`,
  };
}
