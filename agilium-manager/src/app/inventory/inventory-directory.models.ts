export interface InventoryListItem {
  stockId: string;
  description: string;
  type: number;
  capacity: number;
  status: number;
  productCount: number;
}

export interface InventoryPage {
  items: InventoryListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface InventoryFilters {
  status?: number;
  type?: number;
}

export interface InventoryDetail {
  stockId: string;
  description: string;
  type: number;
  capacity: number;
  status: number;
  productCount: number;
}

export interface InventoryWriteRequest {
  description: string;
  type: number | null;
  capacity: number | null;
  status: number | null;
}

export interface InventoryProduct {
  productId: string;
  code: string;
  name: string;
  quantity: number;
  averageCost: number;
  lastPurchasePrice: number;
}

export interface InventoryMovement {
  id: string;
  movedAt: string | null;
  productCode: string | null;
  productName: string | null;
  type: number;
  quantity: number;
  userName: string | null;
  description: string | null;
}

export interface InventoryComposition {
  id: string;
  productCode: string | null;
  productName: string | null;
  componentCode: string | null;
  componentName: string | null;
  quantity: number;
  price: number;
}

export interface InventoryProductPage {
  items: InventoryProduct[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface InventoryMovementPage {
  items: InventoryMovement[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface InventoryCompositionPage {
  items: InventoryComposition[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export type InventoryRecordKind = 'products' | 'movements' | 'composition';

export const INVENTORY_RECORD_PAGE_SIZE = 50;

export const INVENTORY_DESCRIPTION_MAX_LENGTH = 50;
export const INVENTORY_CAPACITY_MAX = 9_999_999.999;
export const INVENTORY_DEFAULT_TYPE = 1;

export const INVENTORY_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Combustível' },
  { value: 2, label: 'Almoxarifado' },
];

export const INVENTORY_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Inativo' },
];

export function inventoryTypeLabel(type: number): string {
  return INVENTORY_TYPES.find((item) => item.value === type)?.label ?? 'Indefinido';
}

export function inventoryStatusLabel(status: number): string {
  return INVENTORY_STATUSES.find((item) => item.value === status)?.label ?? '—';
}

export function inventoryMovementTypeLabel(type: number): string {
  switch (type) {
    case 1:
      return 'Entrada';
    case 2:
      return 'Saída';
    case 3:
      return 'Transferência';
    default:
      return '—';
  }
}
