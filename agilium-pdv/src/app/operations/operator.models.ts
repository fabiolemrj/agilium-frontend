export const OPERATOR_STATUS_TAGS = [
  'TAG:2134',
  'TAG:2135',
  'TAG:2136',
  'TAG:2137',
  'TAG:2138',
  'TAG:2139',
] as const;

export const OPEN_TURN_TAG = 'TAG:2135';
export const CLOSE_TURN_TAG = 'TAG:2136';
export const OPEN_CASH_TAG = 'TAG:2138';
export const CLOSE_CASH_TAG = 'TAG:2139';
export const WITHDRAWAL_TAG = 'TAG:2140';
export const SUPPLY_TAG = 'TAG:2141';

export const MACHINE_NAME_STORAGE_KEY = 'agilium.pdv.machineName';

export interface OpenTurnStatus {
  turnId: string;
  number: number;
  turnDate: string;
  openedAt: string;
  openedByUserId: string;
}

export interface OpenCashStatus {
  cashId: string;
  turnId: string;
  pdvId: string;
  funcId: string;
  number: number;
  status: number;
  openedAt: string;
  openingAmount: number;
  salesTotal: number;
  suppliesTotal: number;
  withdrawalsTotal: number;
  balance: number;
}

export interface OperatorStatus {
  companyId: string;
  userId: string;
  funcId: string | null;
  turn: OpenTurnStatus | null;
  cash: OpenCashStatus | null;
}

export interface OpenTurnResponse {
  turnId: string;
  number: number;
  turnDate: string;
  openedAt: string;
  openedByUserId: string;
}

export interface CloseTurnResponse {
  turnId: string;
  number: number;
}

export interface OpenCashResponse {
  cashId: string;
  turnId: string;
  pdvId: string;
  funcId: string;
  number: number;
  openingAmount: number;
  openingSupply: number;
}

export interface CloseCashResponse {
  cashId: string;
  closingAmount: number;
}

export interface CashMovementResponse {
  movementId: string;
  cashId: string;
  type: 'withdrawal' | 'supply';
  amount: number;
}

export interface CashClosePayload {
  finalWithdrawalAmount?: number;
  finalWithdrawalDescription?: string;
  machineName?: string;
}

export interface CashMovementPayload {
  amount: number;
  description: string;
  machineName?: string;
}
