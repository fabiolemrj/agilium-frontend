export interface ProfileSummary {
  profileId: string;
  description: string;
  userCount: number;
}

export interface PermissionArea {
  areaId: string;
  title: string;
  hierarchy: number;
  order: number;
  subItem: number;
  tag: number | null;
  selected: boolean;
}

export interface ProfilePermissions {
  profileId: string;
  profileName: string;
  areas: PermissionArea[];
}

export interface ProfileCreatedResult {
  id: string;
}

export interface ProfileRenamedResult {
  id: string;
  description: string;
}

export interface ProfilePermissionsResult {
  profileId: string;
  selectedCount: number;
  allAreasSelected: boolean;
}
