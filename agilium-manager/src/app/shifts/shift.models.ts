export interface ShiftItem {
  id: string;
  number: number | null;
  date: string | null;
  openedAt: string | null;
  closedAt: string | null;
  companyName: string;
  openedBy: string | null;
  closedBy: string | null;
  notes: string | null;
}

export interface ShiftPage {
  items: ShiftItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ShiftWriteResult {
  id: string;
  number: number | null;
}

export const SHIFT_OPEN_TAG = 'TAG:2135';
export const SHIFT_CLOSE_TAG = 'TAG:2136';
export const SHIFT_OBSERVATIONS_MAX_LENGTH = 255;

const shiftErrorMessages: Record<string, string> = {
  SHIFT_ALREADY_OPEN: 'Já existe um turno aberto para a empresa.',
  SHIFT_NOT_FOUND: 'Turno não encontrado.',
  SHIFT_ALREADY_CLOSED: 'Turno já está fechado.',
  SHIFT_HAS_OPEN_CASH: 'Não é possível fechar o turno: existe caixa aberto neste turno.',
  SHIFT_REFERENCE_MISSING: 'Usuário ou empresa do turno não encontrados.',
  ACTOR_NOT_IDENTIFIED: 'Sessão sem identificação de usuário. Entre novamente.',
};

export function shiftWriteErrorMessage(status: number, code?: string | null): string {
  if (status === 401) {
    return 'Sessão expirada. Entre novamente.';
  }

  if (status === 403) {
    return 'Sem permissão para abrir ou fechar turnos.';
  }

  if (code && shiftErrorMessages[code]) {
    return shiftErrorMessages[code];
  }

  return 'Não foi possível concluir a operação no turno. Tente novamente.';
}

export function formatShiftDateTime(value: string | null): string {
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

export function formatShiftDate(value: string | null): string {
  if (!value) {
    return '—';
  }

  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : value;
}
