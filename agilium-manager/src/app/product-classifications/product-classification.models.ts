export type ProductClassificationKind = 'departments' | 'brands';

export interface ProductClassificationItem {
  id: string;
  code: string;
  name: string;
  status: number;
  productCount: number;
}

export interface ProductClassificationPage {
  items: ProductClassificationItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ProductClassificationWriteRequest {
  name: string;
  status: number | null;
}

export interface ProductClassificationConfig {
  kind: ProductClassificationKind;
  path: string;
  title: string;
  singular: string;
  plural: string;
  newTitle: string;
  editTitle: string;
  searchLabel: string;
  nameMaxLength: number;
  createTag: string;
  updateTag: string;
  deleteTag: string;
  inUseError: string;
  inUseMessage: string;
  description: string;
}

export const PRODUCT_CLASSIFICATION_CONFIGS: Record<
  ProductClassificationKind,
  ProductClassificationConfig
> = {
  departments: {
    kind: 'departments',
    path: '/products/departments',
    title: 'Departamentos',
    singular: 'departamento',
    plural: 'departamentos',
    newTitle: 'Novo departamento',
    editTitle: 'Editar departamento',
    searchLabel: 'Buscar por nome ou código do departamento',
    nameMaxLength: 50,
    createTag: 'TAG:2176',
    updateTag: 'TAG:2179',
    deleteTag: 'TAG:2177',
    inUseError: 'PRODUCT_DEPARTMENT_IN_USE',
    inUseMessage: 'Não é possível excluir: o departamento está associado a produtos.',
    description: 'Departamentos usados para classificar os produtos do catálogo.',
  },
  brands: {
    kind: 'brands',
    path: '/products/brands',
    title: 'Marcas',
    singular: 'marca',
    plural: 'marcas',
    newTitle: 'Nova marca',
    editTitle: 'Editar marca',
    searchLabel: 'Buscar por nome ou código da marca',
    nameMaxLength: 30,
    createTag: 'TAG:2182',
    updateTag: 'TAG:2185',
    deleteTag: 'TAG:2183',
    inUseError: 'PRODUCT_BRAND_IN_USE',
    inUseMessage: 'Não é possível excluir: a marca está associada a produtos.',
    description: 'Marcas usadas para classificar os produtos do catálogo.',
  },
};

export function productClassificationConfig(
  kind: ProductClassificationKind,
): ProductClassificationConfig {
  return PRODUCT_CLASSIFICATION_CONFIGS[kind];
}

export function productClassificationStatusLabel(status: number): string {
  switch (status) {
    case 1:
      return 'Ativo';
    case 0:
      return 'Inativo';
    default:
      return 'Indefinido';
  }
}
