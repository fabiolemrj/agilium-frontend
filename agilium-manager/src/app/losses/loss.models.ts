export const LOSS_MOVEMENT_LOSS = 1;
export const LOSS_MOVEMENT_SURPLUS = 2;

export const LOSS_REASON_BREAKAGE = 1;
export const LOSS_REASON_CLIENT_RETURN = 2;
export const LOSS_REASON_EXPIRED = 3;
export const LOSS_REASON_BALANCE_ADJUSTMENT = 4;
export const LOSS_REASON_OPERATIONAL_FAILURE = 5;
export const LOSS_REASON_OTHER = 6;

export const LOSS_CREATE_TAG = 'TAG:2102';
export const LOSS_UPDATE_TAG = 'TAG:2105';
export const LOSS_DELETE_TAG = 'TAG:2103';

export const LOSS_OBSERVATION_MAX_LENGTH = 200;
export const LOSS_QUANTITY_MAX = 9_999_999.999;
export const LOSS_PRODUCT_OPTION_LIMIT = 200;

export interface LossListItem {
  lossId: string;
  code: string;
  occurredAt: string | null;
  productId: string | null;
  productName: string | null;
  unit: string | null;
  stockId: string | null;
  stockDescription: string | null;
  quantity: number;
  movement: number;
  reason: number;
  userName: string | null;
  observation: string | null;
}

export interface LossPage {
  items: LossListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface LossFilters {
  movement?: number;
  reason?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface LossDetail {
  lossId: string;
  code: string;
  occurredAt: string | null;
  productId: string | null;
  productName: string | null;
  unit: string | null;
  stockId: string | null;
  stockDescription: string | null;
  quantity: number;
  movement: number;
  reason: number;
  userName: string | null;
  observation: string | null;
  averageCost: number | null;
  historyId: string | null;
}

export interface LossWriteRequest {
  stockId: string;
  productId: string;
  movement: number;
  reason: number;
  quantity: number;
  observation: string | null;
}

export interface LossWriteResponse {
  id: string;
  code?: string | null;
}

export interface LossStockOption {
  stockId: string;
  description: string;
}

export interface LossLookups {
  stocks: LossStockOption[];
}

export interface LossProductOption {
  productId: string;
  code: string;
  name: string;
  unit: string | null;
}

export const LOSS_MOVEMENTS: readonly { value: number; label: string }[] = [
  { value: LOSS_MOVEMENT_LOSS, label: 'Perda' },
  { value: LOSS_MOVEMENT_SURPLUS, label: 'Sobra' },
];

export const LOSS_REASONS: readonly { value: number; label: string }[] = [
  { value: LOSS_REASON_BREAKAGE, label: 'Quebra ou Inutilização' },
  { value: LOSS_REASON_CLIENT_RETURN, label: 'Devolução de Cliente' },
  { value: LOSS_REASON_EXPIRED, label: 'Validade Vencida' },
  { value: LOSS_REASON_BALANCE_ADJUSTMENT, label: 'Acerto de Saldo' },
  { value: LOSS_REASON_OPERATIONAL_FAILURE, label: 'Falha Operacional' },
  { value: LOSS_REASON_OTHER, label: 'Outros' },
];

export function lossMovementLabel(movement: number): string {
  return LOSS_MOVEMENTS.find((item) => item.value === movement)?.label ?? 'Indefinido';
}

export function lossReasonLabel(reason: number): string {
  return LOSS_REASONS.find((item) => item.value === reason)?.label ?? 'Indefinido';
}
