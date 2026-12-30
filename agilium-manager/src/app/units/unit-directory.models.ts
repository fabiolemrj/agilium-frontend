export interface UnitListItem {
  unitId: string;
  sigla: string;
  description: string;
  status: number;
}

export interface UnitPage {
  items: UnitListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface UnitFilters {
  status?: number;
}

export interface UnitDetail {
  unitId: string;
  sigla: string;
  description: string;
  status: number;
}

export interface UnitWriteRequest {
  sigla: string;
  description: string;
  status: number | null;
}

export const UNIT_SIGLA_MAX_LENGTH = 5;
export const UNIT_DESCRIPTION_MAX_LENGTH = 30;

export const UNIT_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Inativo' },
];

export function unitStatusLabel(status: number): string {
  return UNIT_STATUSES.find((item) => item.value === status)?.label ?? '—';
}
