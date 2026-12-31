export interface AboutLicenseInfo {
  registered: boolean;
  registeredPdvCount: number;
}

export interface AboutInfo {
  applicationName: string;
  productName: string;
  apiVersion: string;
  framework: string;
  buildDateUtc: string | null;
  supportEmail: string;
  website: string;
  developers: string[];
  license: AboutLicenseInfo;
  companyName: string | null;
}

export const ABOUT_VIEW_TAG = 'TAG:1011';

export function formatBuildDate(value: string | null): string {
  if (!value) {
    return '—';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}
