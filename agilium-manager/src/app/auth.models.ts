export interface LoginRequest {
  application: 'MANAGER';
  userName: string;
  password: string;
  companyId: string;
}

export interface AuthenticatedUser {
  id: number;
  userName: string;
  displayName: string;
  companyId: number;
  roles: string[];
  permissions: string[];
}

export interface LoginResponse {
  succeeded: boolean;
  user: AuthenticatedUser | null;
  accessToken: string | null;
  errorCode: string | null;
  requiresPasswordChange: boolean;
}

export interface CompanyOption {
  companyId: string;
  displayName: string;
}
