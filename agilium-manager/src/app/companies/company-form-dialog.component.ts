import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  COMPANY_CODE_MAX_LENGTH,
  COMPANY_CONTACT_TYPES,
  COMPANY_CRT_OPTIONS,
  COMPANY_TYPE_OPTIONS,
  CompanyWriteRequest,
} from './company-directory.models';
import { CompanyDirectoryService } from './company-directory.service';

interface ContactForm {
  type: string;
  description1: string;
  description2: string;
}

interface CompanyFormState {
  code: string;
  corporateName: string;
  fantasyName: string;
  cnpj: string;
  stateRegistration: string;
  stateRegistrationLinked: string;
  municipalRegistration: string;
  distributorName: string;
  juntaRegistration: string;
  storageCapacity: string;
  isMicroCompany: string;
  isPresumedProfit: string;
  companyType: string;
  crt: string;
  cscId: string;
  csc: string;
  cnae: string;
  cscHomologId: string;
  cscHomolog: string;
  siteMercadoStoreId: string;
  siteMercadoClientId: string;
  siteMercadoClientSecret: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  zipCode: string;
  city: string;
  state: string;
  country: string;
  ibge: string;
  reference: string;
  contacts: ContactForm[];
}

type CompanyFormField = Exclude<keyof CompanyFormState, 'contacts'>;

const codePattern = /^\d+$/;

function emptyForm(): CompanyFormState {
  return {
    code: '',
    corporateName: '',
    fantasyName: '',
    cnpj: '',
    stateRegistration: '',
    stateRegistrationLinked: '',
    municipalRegistration: '',
    distributorName: '',
    juntaRegistration: '',
    storageCapacity: '',
    isMicroCompany: '0',
    isPresumedProfit: '0',
    companyType: '2',
    crt: '1',
    cscId: '',
    csc: '',
    cnae: '',
    cscHomologId: '',
    cscHomolog: '',
    siteMercadoStoreId: '',
    siteMercadoClientId: '',
    siteMercadoClientSecret: '',
    street: '',
    number: '',
    complement: '',
    district: '',
    zipCode: '',
    city: '',
    state: '',
    country: '',
    ibge: '',
    reference: '',
    contacts: [],
  };
}

const knownServerFields = new Set<string>([
  'code',
  'corporateName',
  'fantasyName',
  'cnpj',
  'stateRegistration',
  'stateRegistrationLinked',
  'municipalRegistration',
  'distributorName',
  'juntaRegistration',
  'storageCapacity',
  'isMicroCompany',
  'isPresumedProfit',
  'companyType',
  'crt',
  'cscId',
  'csc',
  'cnae',
  'cscHomologId',
  'cscHomolog',
  'siteMercadoStoreId',
  'siteMercadoClientId',
  'siteMercadoClientSecret',
  'address.street',
  'address.number',
  'address.complement',
  'address.district',
  'address.zipCode',
  'address.city',
  'address.state',
  'address.country',
  'address.ibge',
  'address.reference',
  'contacts',
]);

function normalizeOptional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeSecret(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function parseDecimal(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const normalized = trimmed.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return Number.NaN;
  }

  return Number(normalized);
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (!/^\d+$/.test(trimmed)) {
    return Number.NaN;
  }

  return Number(trimmed);
}

@Component({
  selector: 'app-company-form-dialog',
  templateUrl: './company-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './company-form-dialog.component.scss'],
})
export class CompanyFormDialogComponent implements OnInit {
  private readonly directory = inject(CompanyDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly companyId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<CompanyFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly hasCsc = signal(false);
  protected readonly hasCscHomolog = signal(false);
  protected readonly hasSiteMercadoClientSecret = signal(false);

  protected readonly contactTypes = COMPANY_CONTACT_TYPES;
  protected readonly companyTypes = COMPANY_TYPE_OPTIONS;
  protected readonly crtOptions = COMPANY_CRT_OPTIONS;
  protected readonly codeMaxLength = COMPANY_CODE_MAX_LENGTH;

  protected readonly isEdit = () => this.companyId() !== null;

  ngOnInit(): void {
    const id = this.companyId();
    if (id === null) {
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.hasCsc.set(detail.hasCsc);
        this.hasCscHomolog.set(detail.hasCscHomolog);
        this.hasSiteMercadoClientSecret.set(detail.hasSiteMercadoClientSecret);
        this.form.set({
          code: detail.code ?? '',
          corporateName: detail.corporateName ?? '',
          fantasyName: detail.fantasyName ?? '',
          cnpj: detail.cnpj ?? '',
          stateRegistration: detail.stateRegistration ?? '',
          stateRegistrationLinked: detail.stateRegistrationLinked ?? '',
          municipalRegistration: detail.municipalRegistration ?? '',
          distributorName: detail.distributorName ?? '',
          juntaRegistration: detail.juntaRegistration ?? '',
          storageCapacity:
            detail.storageCapacity === null ? '' : String(detail.storageCapacity),
          isMicroCompany: String(detail.isMicroCompany),
          isPresumedProfit: String(detail.isPresumedProfit),
          companyType: detail.companyType === null ? '' : String(detail.companyType),
          crt: detail.crt === null ? '' : String(detail.crt),
          cscId: detail.cscId ?? '',
          csc: '',
          cnae: detail.cnae ?? '',
          cscHomologId: detail.cscHomologId ?? '',
          cscHomolog: '',
          siteMercadoStoreId: detail.siteMercadoStoreId ?? '',
          siteMercadoClientId: detail.siteMercadoClientId ?? '',
          siteMercadoClientSecret: '',
          street: detail.address?.street ?? '',
          number: detail.address?.number ?? '',
          complement: detail.address?.complement ?? '',
          district: detail.address?.district ?? '',
          zipCode: detail.address?.zipCode ?? '',
          city: detail.address?.city ?? '',
          state: detail.address?.state ?? '',
          country: detail.address?.country ?? '',
          ibge:
            detail.address?.ibge === null || detail.address?.ibge === undefined
              ? ''
              : String(detail.address.ibge),
          reference: detail.address?.reference ?? '',
          contacts: detail.contacts.map((contact) => ({
            type: String(contact.type),
            description1: contact.description1 ?? '',
            description2: contact.description2 ?? '',
          })),
        });
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar empresas.'
            : 'Não foi possível carregar a empresa. Tente novamente.',
        );
      },
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.saving()) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving()) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected updateField(field: CompanyFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      const value = target.value;
      this.form.update((current) => ({ ...current, [field]: value }));
    }

    this.clearFieldError(field);
  }

  protected updateContact(index: number, field: keyof ContactForm, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }

    this.form.update((current) => ({
      ...current,
      contacts: current.contacts.map((contact, contactIndex) =>
        contactIndex === index ? { ...contact, [field]: target.value } : contact,
      ),
    }));
    this.clearFieldError('contacts');
  }

  protected addContact(): void {
    this.form.update((current) => ({
      ...current,
      contacts: [...current.contacts, { type: '2', description1: '', description2: '' }],
    }));
  }

  protected removeContact(index: number): void {
    this.form.update((current) => ({
      ...current,
      contacts: current.contacts.filter((_, contactIndex) => contactIndex !== index),
    }));
    this.clearFieldError('contacts');
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected contactFieldError(index: number, field: string): string | null {
    return (
      this.fieldErrors()[`contacts[${index}].${field}`] ??
      (field === 'description1' ? this.fieldErrors()['contacts'] ?? null : null)
    );
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.companyId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null ? this.directory.create(payload) : this.directory.update(id, payload);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit(id === null);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applyServerError(error);
      },
    });
  }

  private buildRequest(): CompanyWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};
    const editing = this.isEdit();

    const code = current.code.trim();
    if (code.length > 0) {
      if (code.length > COMPANY_CODE_MAX_LENGTH) {
        errors['code'] = `O código deve ter no máximo ${COMPANY_CODE_MAX_LENGTH} caracteres.`;
      } else if (!codePattern.test(code)) {
        errors['code'] = 'O código deve conter apenas números.';
      }
    }

    const corporateName = current.corporateName.trim();
    if (corporateName.length === 0) {
      errors['corporateName'] = 'Informe a razão social.';
    } else if (corporateName.length > 70) {
      errors['corporateName'] = 'A razão social deve ter no máximo 70 caracteres.';
    }

    const fantasyName = current.fantasyName.trim();
    if (fantasyName.length === 0) {
      errors['fantasyName'] = 'Informe o nome fantasia.';
    } else if (fantasyName.length > 70) {
      errors['fantasyName'] = 'O nome fantasia deve ter no máximo 70 caracteres.';
    }

    const cnpj = current.cnpj.trim();
    if (cnpj.length === 0) {
      errors['cnpj'] = 'Informe o CNPJ.';
    } else if (cnpj.length > 20) {
      errors['cnpj'] = 'O CNPJ deve ter no máximo 20 caracteres.';
    }

    const companyType = Number(current.companyType);
    if (!Number.isInteger(companyType) || companyType < 1 || companyType > 3) {
      errors['companyType'] = 'Selecione o tipo de empresa.';
    }

    const crt = Number(current.crt);
    if (!Number.isInteger(crt) || crt < 1 || crt > 3) {
      errors['crt'] = 'Selecione o código de regime tributário.';
    }

    const storageCapacity = parseDecimal(current.storageCapacity);
    if (storageCapacity !== null) {
      if (Number.isNaN(storageCapacity)) {
        errors['storageCapacity'] = 'Informe uma capacidade numérica válida.';
      } else if (storageCapacity < 0 || storageCapacity > 9999999.999) {
        errors['storageCapacity'] = 'Capacidade deve estar entre 0 e 9999999,999.';
      } else if (Math.round(storageCapacity * 1000) / 1000 !== storageCapacity) {
        errors['storageCapacity'] = 'Informe no máximo 3 casas decimais.';
      }
    }

    const ibge = parseInteger(current.ibge);
    if (ibge !== null && (Number.isNaN(ibge) || ibge < 0)) {
      errors['address.ibge'] = 'Informe um código IBGE válido.';
    }

    const street = current.street.trim();
    if (street.length === 0) {
      errors['address.street'] = 'Informe o endereço.';
    } else if (street.length > 90) {
      errors['address.street'] = 'O endereço deve ter no máximo 90 caracteres.';
    }

    current.contacts.forEach((contact, index) => {
      if (contact.description1.trim().length === 0) {
        errors[`contacts[${index}].description1`] = 'Informe a descrição do contato.';
      }
    });

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      code: normalizeOptional(code),
      corporateName,
      fantasyName,
      cnpj,
      stateRegistration: normalizeOptional(current.stateRegistration),
      stateRegistrationLinked: normalizeOptional(current.stateRegistrationLinked),
      municipalRegistration: normalizeOptional(current.municipalRegistration),
      distributorName: normalizeOptional(current.distributorName),
      juntaRegistration: normalizeOptional(current.juntaRegistration),
      storageCapacity,
      isMicroCompany: Number(current.isMicroCompany),
      isPresumedProfit: Number(current.isPresumedProfit),
      companyType,
      crt,
      cscId: normalizeOptional(current.cscId),
      csc: editing ? normalizeSecret(current.csc) : normalizeOptional(current.csc),
      cnae: normalizeOptional(current.cnae),
      cscHomologId: normalizeOptional(current.cscHomologId),
      cscHomolog: editing
        ? normalizeSecret(current.cscHomolog)
        : normalizeOptional(current.cscHomolog),
      siteMercadoStoreId: normalizeOptional(current.siteMercadoStoreId),
      siteMercadoClientId: normalizeOptional(current.siteMercadoClientId),
      siteMercadoClientSecret: editing
        ? normalizeSecret(current.siteMercadoClientSecret)
        : normalizeOptional(current.siteMercadoClientSecret),
      address: {
        street,
        number: normalizeOptional(current.number),
        complement: normalizeOptional(current.complement),
        district: normalizeOptional(current.district),
        zipCode: normalizeOptional(current.zipCode),
        city: normalizeOptional(current.city),
        state: normalizeOptional(current.state),
        country: normalizeOptional(current.country),
        ibge,
        reference: normalizeOptional(current.reference),
      },
      contacts: current.contacts.map((contact) => ({
        type: Number(contact.type),
        description1: normalizeOptional(contact.description1),
        description2: normalizeOptional(contact.description2),
      })),
    };
  }

  private clearFieldError(field: string): void {
    const current = this.fieldErrors();
    if (!current[field]) {
      return;
    }

    const next = { ...current };
    delete next[field];
    this.fieldErrors.set(next);
    if (Object.keys(next).length === 0) {
      this.formError.set(null);
    }
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) {
        const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
        if (body?.errors) {
          const fieldErrors: Record<string, string> = {};
          for (const key of Object.keys(body.errors)) {
            if (knownServerFields.has(key)) {
              fieldErrors[key] = this.serverFieldMessage(key, body.errors[key]);
            } else if (key.startsWith('contacts[')) {
              fieldErrors[key] = 'Verifique o contato informado.';
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            return;
          }
        }

        if (body?.error === 'COMPANY_REFERENCE_MISSING') {
          this.formError.set('Endereço da empresa inválido.');
          return;
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 401) {
        this.formError.set('Sessão expirada. Entre novamente para salvar.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para salvar empresas.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Empresa não encontrada.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        if (code === 'COMPANY_CODE_IN_USE') {
          this.fieldErrors.set({ code: 'Já existe uma empresa com este código.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (code === 'COMPANY_IN_USE') {
          this.formError.set(
            'Não foi possível salvar: a empresa está em uso por outros cadastros.',
          );
          return;
        }

        this.formError.set('Não foi possível salvar a empresa: registro duplicado ou em uso.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a empresa. Tente novamente.');
  }

  private serverFieldMessage(field: string, messages: string[] | undefined): string {
    switch (field) {
      case 'code':
        return 'Código inválido: use até 6 dígitos.';
      case 'corporateName':
        return 'Razão social inválida (até 70 caracteres).';
      case 'fantasyName':
        return 'Nome fantasia inválido (até 70 caracteres).';
      case 'cnpj':
        return 'CNPJ inválido (até 20 caracteres).';
      case 'companyType':
        return 'Tipo de empresa inválido.';
      case 'crt':
        return 'Código de regime tributário inválido.';
      case 'storageCapacity':
        return 'Capacidade inválida.';
      case 'address.street':
        return 'Endereço obrigatório (até 90 caracteres).';
      case 'contacts':
        return 'Verifique os contatos informados.';
      default:
        return messages?.[0] ?? 'Valor inválido.';
    }
  }
}
