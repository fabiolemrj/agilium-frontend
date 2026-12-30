export const INVENTORY_COUNT_STATUS_CANCELLED = 0;
export const INVENTORY_COUNT_STATUS_OPEN = 1;
export const INVENTORY_COUNT_STATUS_IN_PROGRESS = 2;
export const INVENTORY_COUNT_STATUS_FINISHED = 3;

export const INVENTORY_COUNT_ANALYSIS_MANUAL = 1;
export const INVENTORY_COUNT_ANALYSIS_APP = 2;

export const INVENTORY_COUNT_CREATE_TAG = 'TAG:2108';
export const INVENTORY_COUNT_UPDATE_TAG = 'TAG:2111';
export const INVENTORY_COUNT_CANCEL_TAG = 'TAG:2109';
export const INVENTORY_COUNT_START_TAG = 'TAG:2113';
export const INVENTORY_COUNT_FINISH_TAG = 'TAG:2114';
export const INVENTORY_COUNT_ADD_ITEMS_TAG = 'TAG:2117';
export const INVENTORY_COUNT_REMOVE_ITEMS_TAG = 'TAG:2118';
export const INVENTORY_COUNT_ADD_STOCK_ITEMS_TAG = 'TAG:2119';

export const INVENTORY_COUNT_DESCRIPTION_MAX_LENGTH = 50;
export const INVENTORY_COUNT_OBSERVATION_MAX_LENGTH = 500;
export const INVENTORY_COUNT_ITEM_PAGE_SIZE = 50;
export const INVENTORY_COUNT_MAX_ANALYZED_QUANTITY = 9_999_999.999;

export interface InventoryCountListItem {
  id: string;
  code: string;
  description: string;
  date: string | null;
  status: number;
  analysisType: number;
  stockId: string;
  stockDescription: string;
  itemCount: number;
  analyzedCount: number;
}

export interface InventoryCountPage {
  items: InventoryCountListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface InventoryCountFilters {
  status?: number;
}

export interface InventoryCountDetail {
  id: string;
  code: string;
  description: string;
  date: string | null;
  status: number;
  analysisType: number;
  stockId: string;
  stockDescription: string;
  observation: string | null;
  itemCount: number;
  analyzedCount: number;
}

export interface InventoryCountWriteRequest {
  description: string;
  stockId: string;
  date: string | null;
  analysisType: number | null;
  observation: string | null;
}

export interface InventoryCountWriteResponse {
  id: string;
  count?: number | null;
}

export interface InventoryCountStockOption {
  stockId: string;
  description: string;
}

export interface InventoryCountGroupOption {
  groupId: string;
  name: string;
}

export interface InventoryCountLookups {
  stocks: InventoryCountStockOption[];
  groups: InventoryCountGroupOption[];
}

export interface InventoryCountProductOption {
  productId: string;
  code: string;
  name: string;
  groupName: string | null;
}

export interface InventoryCountItem {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  groupName: string | null;
  analysisUser: string | null;
  analyzedAt: string | null;
  analyzedQuantity: number | null;
  stockQuantity: number | null;
  averageCost: number | null;
  difference: number;
  balance: string;
}

export interface InventoryCountItemPage {
  items: InventoryCountItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const INVENTORY_COUNT_STATUSES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Cancelado' },
  { value: 1, label: 'Aberto' },
  { value: 2, label: 'Em Execução' },
  { value: 3, label: 'Concluído' },
];

export const INVENTORY_COUNT_ANALYSIS_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Manual' },
  { value: 2, label: 'App' },
];

export function inventoryCountStatusLabel(status: number): string {
  return INVENTORY_COUNT_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function inventoryCountAnalysisTypeLabel(type: number): string {
  return INVENTORY_COUNT_ANALYSIS_TYPES.find((item) => item.value === type)?.label ?? 'Indefinido';
}

export function inventoryCountBalanceLabel(balance: string): string {
  switch (balance) {
    case 'P':
      return 'Perda';
    case 'S':
      return 'Sobra';
    default:
      return '—';
  }
}
