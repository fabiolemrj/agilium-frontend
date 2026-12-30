export const SETTINGS_TAG = 'TAG:1015';

export const SETTING_KIND_TEXT = 'text';
export const SETTING_KIND_NUMBER = 'number';
export const SETTING_KIND_MONEY = 'money';
export const SETTING_KIND_FLAG = 'flag';
export const SETTING_KIND_OPTION = 'option';
export const SETTING_KIND_SECRET = 'secret';
export const SETTING_KIND_STATUS = 'status';

export interface PdvSettingItem {
  key: string;
  label: string;
  description: string | null;
  kind: string;
  value: string | null;
  displayValue: string;
  isSecret: boolean;
  isSet: boolean;
}

export interface PdvSettingsGroup {
  id: string;
  title: string;
  description: string;
  items: PdvSettingItem[];
}

export interface PdvSettings {
  companyId: string;
  groups: PdvSettingsGroup[];
}

export function settingKindLabel(item: PdvSettingItem): string {
  switch (item.kind) {
    case SETTING_KIND_SECRET:
      return 'Protegido';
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
