export interface EmployeeListItem {
  employeeId: string;
  code: string;
  name: string;
  status: number;
  shift: number;
  document: string | null;
  rfidCode: string | null;
  userName: string | null;
  profileName: string | null;
  companyName: string | null;
}

export interface EmployeePage {
  items: EmployeeListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface EmployeeAddress {
  addressId: string;
  street: string;
  number: string | null;
  complement: string | null;
  district: string | null;
  zipCode: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  ibge: number | null;
  reference: string | null;
}

export interface EmployeeDetail {
  employeeId: string;
  code: string;
  name: string;
  status: number;
  shift: number;
  nightShift: number;
  role: number;
  cpf: string | null;
  rg: string | null;
  hiredAt: string | null;
  dismissedAt: string | null;
  rfidCode: string | null;
  userId: string | null;
  userName: string | null;
  profileName: string | null;
  address: EmployeeAddress | null;
}

export interface EmployeeUserReference {
  id: string;
  userName: string;
  name: string;
}

export interface EmployeeLookups {
  users: EmployeeUserReference[];
}

export interface EmployeeAddressWriteRequest {
  street: string;
  number: string | null;
  complement: string | null;
  district: string | null;
  zipCode: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  ibge: number | null;
  reference: string | null;
}

export interface EmployeeWriteRequest {
  code: string | null;
  name: string;
  status: number | null;
  shift: number;
  nightShift: number;
  role: number;
  cpf: string | null;
  rg: string | null;
  hiredAt: string | null;
  dismissedAt: string | null;
  rfidCode: string | null;
  userId: string | null;
  address: EmployeeAddressWriteRequest | null;
}

export const EMPLOYEE_CODE_MAX_LENGTH = 6;
export const EMPLOYEE_NAME_MAX_LENGTH = 50;
export const EMPLOYEE_CPF_MAX_LENGTH = 15;
export const EMPLOYEE_RG_MAX_LENGTH = 20;
export const EMPLOYEE_RFID_MAX_LENGTH = 50;
export const EMPLOYEE_STREET_MAX_LENGTH = 90;
export const EMPLOYEE_NUMBER_MAX_LENGTH = 20;
export const EMPLOYEE_COMPLEMENT_MAX_LENGTH = 40;
export const EMPLOYEE_DISTRICT_MAX_LENGTH = 75;
export const EMPLOYEE_ZIP_CODE_MAX_LENGTH = 9;
export const EMPLOYEE_CITY_MAX_LENGTH = 65;
export const EMPLOYEE_STATE_MAX_LENGTH = 2;
export const EMPLOYEE_COUNTRY_MAX_LENGTH = 30;
export const EMPLOYEE_REFERENCE_MAX_LENGTH = 100;

export const EMPLOYEE_STATUSES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Ativo' },
  { value: 0, label: 'Inativo' },
];

export const EMPLOYEE_SHIFTS: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Diurno' },
  { value: 2, label: 'Noturno' },
];

export const EMPLOYEE_ROLES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Usuário Padrão' },
  { value: 2, label: 'Entregador' },
];

export function employeeStatusLabel(status: number): string {
  return EMPLOYEE_STATUSES.find((item) => item.value === status)?.label ?? 'Indefinido';
}

export function employeeShiftLabel(shift: number): string {
  return EMPLOYEE_SHIFTS.find((item) => item.value === shift)?.label ?? 'Indefinido';
}

export function employeeRoleLabel(role: number): string {
  return EMPLOYEE_ROLES.find((item) => item.value === role)?.label ?? 'Indefinido';
}
