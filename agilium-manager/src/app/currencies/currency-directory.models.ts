export interface CurrencyItem {
  currencyId: string;
  code: string;
  name: string;
  status: number;
  documentType: number;
  type: number;
  rate: number | null;
  changeStatus: number;
  shortcutKey: string | null;
  buttonColor: string;
  fontColor: string;
}

export interface CurrencyPage {
  items: CurrencyItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface CurrencyWriteRequest {
  code: string | null;
  name: string;
  status: number | null;
  documentType: number;
  type: number;
  rate: number | null;
  changeStatus: number;
  shortcutKey: string | null;
  buttonColor: string;
  fontColor: string;
}

export const CURRENCY_CODE_MAX_LENGTH = 6;
export const CURRENCY_NAME_MAX_LENGTH = 50;
export const CURRENCY_DEFAULT_BUTTON_COLOR = '#f0f0f0';
export const CURRENCY_DEFAULT_FONT_COLOR = '#000000';

export const CURRENCY_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Inativo' },
];

export const CURRENCY_DOCUMENT_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Todos' },
  { value: 2, label: 'NFC-e' },
  { value: 3, label: 'NF-e' },
];

export const CURRENCY_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Dinheiro' },
  { value: 3, label: 'Cartão de Crédito' },
  { value: 4, label: 'Cartão de Débito' },
  { value: 2, label: 'Cheque' },
  { value: 5, label: 'Crédito Loja' },
  { value: 10, label: 'Vale' },
  { value: 11, label: 'Vale Refeição' },
  { value: 12, label: 'Vale Presente' },
  { value: 13, label: 'Vale Combustível' },
  { value: 14, label: 'Duplicata Mercantil' },
  { value: 15, label: 'Boleto Bancário' },
  { value: 16, label: 'Depósito Bancário' },
  { value: 17, label: 'Pagamento Instantâneo' },
  { value: 18, label: 'Transferência Bancária' },
  { value: 19, label: 'Programa de Fidelidade' },
  { value: 99, label: 'Outros' },
];

export const CURRENCY_CHANGE_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Permite Troco' },
  { value: 0, label: 'Não Permite Troco' },
];

export const CURRENCY_SHORTCUT_KEYS: readonly string[] = [
  '',
  'F2',
  'F3',
  'F4',
  'F7',
  'F8',
  'F9',
  'F11',
  'Ctrl+1',
  'Ctrl+2',
  'Ctrl+3',
  'Ctrl+4',
  'Ctrl+5',
  'Ctrl+6',
  'Ctrl+7',
  'Ctrl+8',
  'Ctrl+9',
  'Ctrl+0',
];

export function currencyStatusLabel(status: number): string {
  return CURRENCY_STATUSES.find((item) => item.value === status)?.label ?? '—';
}

export function currencyDocumentTypeLabel(documentType: number): string {
  return CURRENCY_DOCUMENT_TYPES.find((item) => item.value === documentType)?.label ?? 'Indefinido';
}

export function currencyTypeLabel(type: number): string {
  return CURRENCY_TYPES.find((item) => item.value === type)?.label ?? 'Indefinido';
}

export function currencyChangeStatusLabel(changeStatus: number): string {
  return (
    CURRENCY_CHANGE_STATUSES.find((item) => item.value === changeStatus)?.label ?? 'Indefinido'
  );
}

export function currencyShortcutLabel(shortcutKey: string | null): string {
  const value = (shortcutKey ?? '').trim();
  return value.length === 0 ? 'Nenhum' : value;
}
