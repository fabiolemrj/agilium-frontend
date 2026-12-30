export const SETTINGS_TAG = 'TAG:1015';

export const SETTING_KIND_TEXT = 'text';
export const SETTING_KIND_NUMBER = 'number';
export const SETTING_KIND_MONEY = 'money';
export const SETTING_KIND_FLAG = 'flag';
export const SETTING_KIND_OPTION = 'option';
export const SETTING_KIND_STATUS = 'status';

export interface ManagerSettingItem {
  key: string;
  label: string;
  description: string | null;
  kind: string;
  value: string | null;
  displayValue: string;
  isSecret: boolean;
  isSet: boolean;
}

export interface ManagerSettingsGroup {
  id: string;
  title: string;
  description: string;
  items: ManagerSettingItem[];
}

export interface ManagerSettings {
  companyId: string;
  groups: ManagerSettingsGroup[];
}

export function settingKindLabel(item: ManagerSettingItem): string {
  switch (item.kind) {
    case SETTING_KIND_STATUS:
      return 'Status';
    case SETTING_KIND_FLAG:
      return 'Sim/Não';
    case SETTING_KIND_OPTION:
      return 'Opção';
    case SETTING_KIND_NUMBER:
      return 'Número';
    case SETTING_KIND_MONEY:
      return 'Valor';
    default:
      return 'Texto';
  }
}
