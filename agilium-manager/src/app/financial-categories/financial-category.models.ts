export interface FinancialCategoryItem {
  id: string;
  name: string;
  status: number;
}

export interface FinancialCategoryPage {
  items: FinancialCategoryItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface FinancialCategoryWriteRequest {
  name: string;
  status: number | null;
}

export const FINANCIAL_CATEGORY_NAME_MAX_LENGTH = 20;

export function financialCategoryStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Inativo';
    default:
      return '—';
  }
}
