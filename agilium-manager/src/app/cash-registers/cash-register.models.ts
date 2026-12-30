export type CashRegisterStatus = 'open' | 'closed' | 'unknown';

export type CashRegisterStatusFilter = 'all' | 'open' | 'closed';

export type CashRegisterRecordKind = 'sales' | 'movements' | 'coins';

export interface CashRegisterItem {
  id: string;
  number: number;
  status: CashRegisterStatus;
  operatorName: string;
  shiftNumber: number | null;
  pointOfSaleName: string;
  openedAt: string | null;
  openingAmount: number;
  closedAt: string | null;
  closingAmount: number;
}

export interface CashRegisterPage {
  items: CashRegisterItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface CashSaleItem {
  id: string;
  number: number;
  soldAt: string | null;
  amount: number;
  additionAmount: number;
  discountAmount: number;
  totalAmount: number;
  status: string;
  customerName: string | null;
  customerDocument: string | null;
}

export interface CashMovementItem {
  id: string;
  type: string;
  description: string;
  amount: number;
  status: string;
}

export interface CashCoinItem {
  id: string;
  currencyName: string;
  originalAmount: number;
  correctedAmount: number | null;
  correctionUserName: string | null;
  correctedAt: string | null;
}

export interface CashRegisterRecordPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const CASH_REGISTER_RECORD_PAGE_SIZE = 50;
export const COIN_CORRECTION_TAG = 'TAG:2158';
export const COIN_CORRECTION_MAX_AMOUNT = 999999999.99;

const coinCorrectionErrorMessages: Record<string, string> = {
  CASH_COIN_NOT_FOUND: 'Moeda do caixa não encontrada.',
  CASH_REGISTER_NOT_FOUND: 'Caixa não encontrado.',
  CASH_REFERENCE_MISSING: 'Usuário da correção não encontrado.',
  ACTOR_NOT_IDENTIFIED: 'Sessão sem identificação de usuário. Entre novamente.',
};

export function coinCorrectionErrorMessage(status: number, code?: string | null): string {
  if (status === 401) {
    return 'Sessão expirada. Entre novamente.';
  }

  if (status === 403) {
    return 'Sem permissão para realizar a correção de moedas.';
  }

  if (code && coinCorrectionErrorMessages[code]) {
    return coinCorrectionErrorMessages[code];
  }

  return 'Não foi possível realizar a correção da moeda. Tente novamente.';
}

export function cashRegisterStatusLabel(status: string): string {
  switch (status) {
    case 'open':
      return 'Aberto';
    case 'closed':
      return 'Fechado';
    default:
      return '—';
  }
}

export function cashSaleStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'Ativa';
    case 'cancelled':
      return 'Cancelada';
    default:
      return '—';
  }
}

export function cashMovementTypeLabel(type: string): string {
  switch (type) {
    case 'sangria':
      return 'Sangria';
    case 'suprimento':
      return 'Suprimento';
    default:
      return '—';
  }
}

export function cashMovementStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'Ativo';
    case 'cancelled':
      return 'Cancelado';
    default:
      return '—';
  }
}

export function formatCashDateTime(value: string | null): string {
  if (!value) {
    return '—';
  }

  const [date, time = ''] = value.split('T');
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) {
    return value;
  }

  const hours = time.slice(0, 5);
  return hours ? `${day}/${month}/${year} ${hours}` : `${day}/${month}/${year}`;
}
