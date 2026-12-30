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
