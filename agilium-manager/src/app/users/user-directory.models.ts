export interface UserDirectoryEntry {
  userId: string;
  displayName: string;
  userName: string;
  email: string | null;
  profileName: string | null;
  active: boolean;
  profileId?: string | null;
}

export interface UserUpdateRequest {
  displayName: string;
  userName: string;
  email: string | null;
  profileId: string;
}

export interface UserActiveResult {
  id: string;
  active: boolean;
}

export interface UserCompanyUpdateResult {
  userId: string;
  authorizedCount: number;
  allCompaniesAuthorized: boolean;
}

export interface UserDirectoryPage {
  items: UserDirectoryEntry[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface UserDirectoryFilters {
  active?: boolean;
  profileId?: string;
}

export interface CompanyAccessEntry {
  companyId: string;
  displayName: string;
  authorized: boolean;
}

export interface UserCompanyAccess {
  userId: string;
  displayName: string;
  companies: CompanyAccessEntry[];
}
