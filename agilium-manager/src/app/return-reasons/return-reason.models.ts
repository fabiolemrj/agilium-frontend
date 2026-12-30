export interface ReturnReasonItem {
  id: string;
  name: string;
  status: number;
  returnCount: number;
}

export interface ReturnReasonPage {
  items: ReturnReasonItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ReturnReasonWriteRequest {
  name: string;
  status: number | null;
}

export const RETURN_REASON_NAME_MAX_LENGTH = 50;

export function returnReasonStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Inativo';
    default:
      return '—';
  }
}
