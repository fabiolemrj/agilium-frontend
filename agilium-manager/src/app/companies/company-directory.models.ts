export interface CompanySummary {
  companyId: string;
  displayName: string;
  authorizedUserCount: number;
}

export interface CompanyUserEntry {
  userId: string;
  displayName: string;
  userName: string;
  active: boolean;
}

export interface CompanyUsers {
  companyId: string;
  displayName: string;
  users: CompanyUserEntry[];
}

export interface CompanyAddress {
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

export interface CompanyContact {
  contactId: string;
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface CompanyDetail {
  companyId: string;
  code: string | null;
  corporateName: string | null;
  fantasyName: string | null;
  cnpj: string | null;
  stateRegistration: string | null;
  stateRegistrationLinked: string | null;
  municipalRegistration: string | null;
  distributorName: string | null;
  juntaRegistration: string | null;
  storageCapacity: number | null;
  isMicroCompany: number;
  isPresumedProfit: number;
  companyType: number | null;
  crt: number | null;
  cscId: string | null;
  hasCsc: boolean;
  cnae: string | null;
  cscHomologId: string | null;
  hasCscHomolog: boolean;
  siteMercadoStoreId: string | null;
  siteMercadoClientId: string | null;
  hasSiteMercadoClientSecret: boolean;
  address: CompanyAddress | null;
  contacts: CompanyContact[];
}

export interface CompanyAddressRequest {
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

export interface CompanyContactRequest {
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface CompanyWriteRequest {
  code: string | null;
  corporateName: string;
  fantasyName: string;
  cnpj: string;
  stateRegistration: string | null;
  stateRegistrationLinked: string | null;
  municipalRegistration: string | null;
  distributorName: string | null;
  juntaRegistration: string | null;
  storageCapacity: number | null;
  isMicroCompany: number;
  isPresumedProfit: number;
  companyType: number;
  crt: number;
  cscId: string | null;
  csc: string | null;
  cnae: string | null;
  cscHomologId: string | null;
  cscHomolog: string | null;
  siteMercadoStoreId: string | null;
  siteMercadoClientId: string | null;
  siteMercadoClientSecret: string | null;
  address: CompanyAddressRequest;
  contacts: CompanyContactRequest[];
}

export const COMPANY_CODE_MAX_LENGTH = 6;
export const COMPANY_CONTACT_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Telefone Residencial' },
  { value: 2, label: 'Telefone Comercial' },
  { value: 3, label: 'Telefone Recado' },
  { value: 4, label: 'Nextel' },
  { value: 5, label: 'WhatsApp' },
  { value: 6, label: 'E-mail' },
  { value: 7, label: 'Site' },
  { value: 8, label: 'Facebook' },
  { value: 9, label: 'Telefone Celular' },
];

export const COMPANY_TYPE_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Posto de Combustível (Pista)' },
  { value: 2, label: 'Loja' },
  { value: 3, label: 'Mista' },
];

export const COMPANY_CRT_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Simples Nacional' },
  { value: 2, label: 'Simples Excesso de Receita Bruta' },
  { value: 3, label: 'Regime Normal' },
];

export function companyContactTypeLabel(type: number): string {
  return COMPANY_CONTACT_TYPES.find((item) => item.value === type)?.label ?? '—';
}

export function companyTypeLabel(type: number | null): string {
  return COMPANY_TYPE_OPTIONS.find((item) => item.value === type)?.label ?? '—';
}

export function companyCrtLabel(crt: number | null): string {
  return COMPANY_CRT_OPTIONS.find((item) => item.value === crt)?.label ?? '—';
}
