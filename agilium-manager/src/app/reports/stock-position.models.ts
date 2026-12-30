export const STOCK_POSITION_REPORT_TAG = 'TAG:2195';

export const STOCK_POSITION_PAGE_SIZE = 50;

export interface StockPositionItem {
  productId: string;
  productCode: string;
  productName: string;
  groupName: string | null;
  quantity: number;
  averageCost: number;
  financialValue: number;
  minimumQuantity: number;
  belowMinimum: boolean;
  situation: string;
}

export interface StockPositionSummary {
  productCount: number;
  totalQuantity: number;
  totalFinancialValue: number;
}

export interface StockPositionResult {
  stockId: string;
  stockDescription: string;
  stockType: number;
  companyName: string | null;
  summary: StockPositionSummary;
  items: StockPositionItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface StockPositionStockOption {
  stockId: string;
  description: string;
  type: number;
}

export interface StockPositionGroupOption {
  groupId: string;
  name: string;
}

export interface StockPositionLookups {
  stocks: StockPositionStockOption[];
  groups: StockPositionGroupOption[];
}

export interface StockPositionFilters {
  stockId: string;
  groupId?: string;
  onlyBelowMinimum: boolean;
}

export function stockTypeLabel(type: number): string {
  switch (type) {
    case 1:
      return 'Combustível';
    case 2:
      return 'Almoxarifado';
    default:
      return 'Indefinido';
  }
}
