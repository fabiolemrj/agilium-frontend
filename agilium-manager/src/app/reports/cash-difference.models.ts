export const CASH_DIFFERENCE_REPORT_TAG = 'TAG:2190';

export const CASH_DIFFERENCE_PAGE_SIZE = 50;

export const CASH_DIFFERENCE_TYPE_MISSING = 1;
export const CASH_DIFFERENCE_TYPE_SURPLUS = 2;

export interface CashDifferenceItem {
  cashRegisterId: string;
  registerNumber: number;
  operatorId: string | null;
  operatorName: string | null;
  openingAmount: number;
  closingAmount: number;
  amount: number;
  type: number;
  classification: string;
  openedAt: string | null;
  closedAt: string | null;
}

export interface CashDifferenceSummary {
  registerCount: number;
  missingCount: number;
  surplusCount: number;
  totalMissing: number;
  totalSurplus: number;
}

export interface CashDifferenceResult {
  dateFrom: string;
  dateTo: string;
  companyName: string | null;
  summary: CashDifferenceSummary;
  items: CashDifferenceItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface CashDifferenceEmployeeOption {
  employeeId: string;
  name: string;
}

export interface CashDifferenceLookups {
  employees: CashDifferenceEmployeeOption[];
}

export interface CashDifferenceFilters {
  dateFrom: string;
  dateTo: string;
  employeeId?: string;
}

export function cashDifferencePeriodDefaults(now = new Date()): { dateFrom: string; dateTo: string } {
  const pad = (part: number) => String(part).padStart(2, '0');
  const value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return { dateFrom: value, dateTo: value };
}
