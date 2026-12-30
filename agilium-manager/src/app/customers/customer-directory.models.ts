export interface CustomerAddress {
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

export interface CustomerContact {
  contactId: string;
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface CustomerListItem {
  clientId: string;
  code: string;
  name: string;
  type: string;
  status: number;
  document: string | null;
  city: string | null;
  state: string | null;
  publicEmail: number;
  publicSms: number;
  createdAt: string | null;
}

export interface CustomerPage {
  items: CustomerListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface CustomerFilters {
  status?: number;
  type?: 'F' | 'J';
}

export interface CustomerDetail {
  clientId: string;
  code: string;
  name: string;
  type: string;
  status: number;
  publicEmail: number;
  publicSms: number;
  createdAt: string | null;
  cpf: string | null;
  rg: string | null;
  birthDate: string | null;
  corporateName: string | null;
  cnpj: string | null;
  stateRegistration: string | null;
  address: CustomerAddress | null;
  billingAddress: CustomerAddress | null;
  invoiceAddress: CustomerAddress | null;
  deliveryAddress: CustomerAddress | null;
  contacts: CustomerContact[];
}

export interface CustomerAddressRequest {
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

export interface CustomerContactRequest {
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface CustomerWriteRequest {
  name: string;
  type: 'F' | 'J';
  status: number;
  publicEmail: number;
  publicSms: number;
  cpf: string | null;
  rg: string | null;
  birthDate: string | null;
  corporateName: string | null;
  cnpj: string | null;
  stateRegistration: string | null;
  address: CustomerAddressRequest | null;
  billingAddress: CustomerAddressRequest | null;
  invoiceAddress: CustomerAddressRequest | null;
  deliveryAddress: CustomerAddressRequest | null;
  contacts: CustomerContactRequest[];
}

export const CUSTOMER_CONTACT_TYPES: readonly { value: number; label: string }[] = [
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

export function customerContactTypeLabel(type: number): string {
  return CUSTOMER_CONTACT_TYPES.find((item) => item.value === type)?.label ?? '—';
}

export function customerTypeLabel(type: string): string {
  return type === 'J' ? 'Jurídica' : type === 'F' ? 'Física' : '—';
}

export function customerStatusLabel(status: number): string {
  return status === 1 ? 'Ativo' : status === 0 ? 'Inativo' : '—';
}
