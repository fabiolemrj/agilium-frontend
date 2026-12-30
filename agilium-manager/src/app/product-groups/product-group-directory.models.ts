export interface ProductGroupListItem {
  id: string;
  code: string;
  name: string;
  status: number;
  productCount: number;
}

export interface ProductGroupPage {
  items: ProductGroupListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ProductGroupDetail {
  groupId: string;
  code: string;
  name: string;
  status: number;
  productCount: number;
  subGroupCount: number;
}

export interface ProductSubGroupItem {
  subGroupId: string;
  groupId: string;
  name: string;
  status: number;
  productCount: number;
}

export interface ProductGroupWriteRequest {
  name: string;
  status: number | null;
}

export const PRODUCT_GROUP_NAME_MAX_LENGTH = 50;
export const PRODUCT_SUBGROUP_NAME_MAX_LENGTH = 50;

export function productGroupStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Inativo';
    default:
      return 'Indefinido';
  }
}
