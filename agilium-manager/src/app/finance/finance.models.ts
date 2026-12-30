export type FinanceKind = 'payable' | 'receivable';

export type FinanceEntryKind = 'eventual' | 'fixed';

export interface FinanceEntryDetails {
  id: string;
  parentId: string | null;
  partyId: string;
  description: string;
  baseAmount: number;
  discountAmount: number;
  additionAmount: number;
  totalAmount: number;
  accountPlanId: string | null;
  categoryId: string | null;
  notes: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  paymentDate: string | null;
  installment: number;
  status: FinanceStatus;
  kind: FinanceKindType;
  companyId: string | null;
}

export interface FinanceWriteRequest {
  partyId: string;
  description: string;
  baseAmount: number;
  discountAmount: number;
  additionAmount: number;
  categoryId: string;
  accountPlanId: string | null;
  dueDate: string;
  notes: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  kind: FinanceEntryKind;
}

export interface FinanceLookupItem {
  id: string;
  name: string;
}

export interface FinanceLookups {
  parties: FinanceLookupItem[];
  categories: FinanceLookupItem[];
  accounts: FinanceLookupItem[];
}

export type FinanceStatus = 'pending' | 'consolidated' | 'unknown';

export type FinanceKindType = 'eventual' | 'fixed' | 'unknown';

export interface FinanceEntry {
  id: string;
  dueDate: string | null;
  paymentDate: string | null;
  partyName: string;
  description: string;
  installment: number;
  totalInstallments: number;
  baseAmount: number;
  discountAmount: number;
  additionAmount: number;
  totalAmount: number;
  accountPlanName: string | null;
  categoryName: string | null;
  status: FinanceStatus;
  kind: FinanceKindType;
  createdDate: string | null;
  parentId: string | null;
}

export interface FinanceConsolidationResult {
  id: string;
  status: FinanceStatus;
  paymentDate: string | null;
  accountingEntryId: string | null;
}

export interface FinanceInstallmentsResult {
  parentId: string;
  created: number;
  totalInstallments: number;
}

export interface FinanceSummary {
  totalAmount: number;
  overdueAmount: number;
  dueTodayAmount: number;
  consolidatedAmount: number;
}

export interface FinancePage {
  items: FinanceEntry[];
  page: number;
  pageSize: number;
  totalCount: number;
  summary: FinanceSummary;
}

export type FinanceStatusFilter = 'all' | 'pending' | 'consolidated';

export type FinancePeriodField = 'due' | 'payment';

export interface FinanceQuery {
  search: string;
  status: FinanceStatusFilter;
  periodField: FinancePeriodField;
  periodFrom: string;
  periodTo: string;
  page: number;
  pageSize: number;
}
