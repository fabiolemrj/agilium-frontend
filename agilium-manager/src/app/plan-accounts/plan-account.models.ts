export type PlanAccountType = 'debit' | 'credit' | 'unknown';

export interface PlanAccountItem {
  id: string;
  parentId: string | null;
  code: string;
  name: string;
  type: PlanAccountType;
  status: number;
  balance: number;
  hasChildren: boolean;
  depth: number;
  selectable: boolean;
}

export interface PlanAccountPage {
  items: PlanAccountItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PlanAccountMovement {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  createdAt: string | null;
  referenceDate: string | null;
  yearMonth: number | null;
  description: string;
  amount: number;
  type: PlanAccountType;
  status: number;
}

export interface PlanAccountMovementsPage {
  items: PlanAccountMovement[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalDebit: number;
  totalCredit: number;
  balance: number;
}

export interface PlanAccountWriteRequest {
  parentId: string | null;
  code: string | null;
  name: string;
  type: number | null;
  status: number | null;
}

export const PLAN_ACCOUNT_NAME_MAX_LENGTH = 50;
export const PLAN_ACCOUNT_CODE_MAX_LENGTH = 20;

export function planAccountTypeLabel(type: PlanAccountType): string {
  switch (type) {
    case 'debit':
      return 'Débito';
    case 'credit':
      return 'Crédito';
    default:
      return '—';
  }
}

export function planAccountStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Inativo';
    default:
      return '—';
  }
}
