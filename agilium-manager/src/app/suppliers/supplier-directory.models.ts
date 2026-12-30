export interface SupplierAddress {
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

export interface SupplierContact {
  contactId: string;
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface SupplierListItem {
  supplierId: string;
  code: string;
  corporateName: string;
  tradeName: string | null;
  type: string;
  document: string | null;
  city: string | null;
  state: string | null;
  status: number;
  taxType: number;
}

export interface SupplierPage {
  items: SupplierListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SupplierFilters {
  status?: number;
  type?: 'F' | 'J';
}

export interface SupplierDetail {
  supplierId: string;
  code: string;
  corporateName: string;
  tradeName: string | null;
  type: string;
  document: string | null;
  stateRegistration: string | null;
  taxType: number;
  status: number;
  address: SupplierAddress | null;
  contacts: SupplierContact[];
}

export interface SupplierAddressRequest {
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

export interface SupplierContactRequest {
  type: number;
  description1: string | null;
  description2: string | null;
}

export interface SupplierWriteRequest {
  corporateName: string;
  tradeName: string | null;
  type: 'F' | 'J';
  document: string | null;
  stateRegistration: string | null;
  taxType: number;
  status: number;
  address: SupplierAddressRequest | null;
  contacts: SupplierContactRequest[];
}

export const SUPPLIER_TAX_TYPES: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Distribuição' },
  { value: 2, label: 'Indústria' },
  { value: 3, label: 'Simples Nacional' },
];

export const SUPPLIER_CONTACT_TYPES: readonly { value: number; label: string }[] = [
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

export function supplierTypeLabel(type: string): string {
  return type === 'J' ? 'Jurídica' : type === 'F' ? 'Física' : '—';
}

export function supplierStatusLabel(status: number): string {
  return status === 1 ? 'Ativo' : status === 0 ? 'Inativo' : '—';
}

export function supplierTaxTypeLabel(taxType: number): string {
  return SUPPLIER_TAX_TYPES.find((item) => item.value === taxType)?.label ?? '—';
}
