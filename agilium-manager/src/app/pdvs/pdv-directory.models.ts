export interface PdvListItem {
  pdvId: string;
  code: string;
  name: string;
  status: number;
  machineName: string | null;
  stockId: string | null;
  stockName: string | null;
  certificatePath: string | null;
}

export interface PdvPage {
  items: PdvListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PdvStockReference {
  id: string;
  name: string;
}

export interface PdvLookups {
  stocks: PdvStockReference[];
}

export interface PdvDetail {
  pdvId: string;
  code: string;
  name: string;
  status: number;
  stockId: string | null;
  stockName: string | null;
  machineName: string | null;
  certificatePath: string | null;
  hasCertificatePassword: boolean;
  printerName: string | null;
  printerPort: string | null;
  usesDrawer: number;
  scaleModel: number;
  scaleHandshake: number;
  scaleParity: number;
  scaleStopBits: number;
  scaleDataBits: number;
  scaleBaudRate: number;
  scalePort: string | null;
}

export interface PdvWriteRequest {
  code: string | null;
  name: string;
  status: number | null;
  stockId: string;
  certificatePath: string | null;
  certificatePassword: string | null;
  printerName: string | null;
  printerPort: string | null;
  usesDrawer: number;
  scaleModel: number;
  scaleHandshake: number;
  scaleParity: number;
  scaleStopBits: number;
  scaleDataBits: number;
  scaleBaudRate: number;
  scalePort: string | null;
}

export const PDV_CODE_MAX_LENGTH = 6;
export const PDV_NAME_MAX_LENGTH = 50;
export const PDV_CERTIFICATE_PATH_MAX_LENGTH = 255;
export const PDV_CERTIFICATE_PASSWORD_MAX_LENGTH = 30;
export const PDV_PRINTER_NAME_MAX_LENGTH = 100;
export const PDV_PRINTER_PORT_MAX_LENGTH = 20;
export const PDV_SCALE_PORT_MAX_LENGTH = 20;
export const PDV_SCALE_INDEX_MIN = -1;
export const PDV_SCALE_INDEX_MAX = 99;

export const PDV_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Inativo' },
];

export const PDV_BALANCE_HANDSHAKE_OPTIONS: readonly string[] = [
  'Nenhum',
  'XON/XOFF',
  'RTS/CTS',
  'DTR/DSR',
];

export const PDV_BALANCE_PARITY_OPTIONS: readonly string[] = [
  'none',
  'odd',
  'even',
  'mark',
  'space',
];

export const PDV_BALANCE_STOP_BITS_OPTIONS: readonly string[] = ['s1', 's1,5', 's2'];

export const PDV_BALANCE_DATA_BITS_OPTIONS: readonly number[] = [5, 6, 7, 8];

export const PDV_BALANCE_BAUD_RATE_OPTIONS: readonly number[] = [
  110, 300, 600, 1200, 2400, 4800, 9600, 14400, 19200, 38400, 56000, 57600,
];

export const PDV_BALANCE_PORT_OPTIONS: readonly string[] = [
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
];

export function pdvStatusLabel(status: number): string {
  return PDV_STATUSES.find((item) => item.value === status)?.label ?? '—';
}
