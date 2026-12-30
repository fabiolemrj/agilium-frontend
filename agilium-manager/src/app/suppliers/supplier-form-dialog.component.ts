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
  SUPPLIER_CONTACT_TYPES,
  SUPPLIER_TAX_TYPES,
  SupplierAddressRequest,
  SupplierContactRequest,
  SupplierWriteRequest,
} from './supplier-directory.models';
import { SupplierDirectoryService } from './supplier-directory.service';

interface ContactForm {
  type: string;
  description1: string;
  description2: string;
}

interface SupplierFormState {
  corporateName: string;
  tradeName: string;
  type: string;
  document: string;
  stateRegistration: string;
  taxType: string;
  status: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  zipCode: string;
  city: string;
  state: string;
  country: string;
  contacts: ContactForm[];
}

function emptyForm(): SupplierFormState {
  return {
    corporateName: '',
    tradeName: '',
    type: 'J',
    document: '',
    stateRegistration: '',
    taxType: '1',
    status: '1',
    street: '',
    number: '',
    complement: '',
    district: '',
    zipCode: '',
    city: '',
    state: '',
    country: '',
    contacts: [],
  };
}

const knownServerFields = new Set([
  'corporateName',
  'tradeName',
  'type',
  'document',
  'stateRegistration',
  'taxType',
  'status',
  'address',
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
]);

type SupplierFormTab = 'identity' | 'address' | 'contacts';

const identityFields = new Set([
  'corporateName',
  'tradeName',
  'type',
  'document',
  'stateRegistration',
  'taxType',
  'status',
]);

@Component({
  selector: 'app-supplier-form-dialog',
  templateUrl: './supplier-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './supplier-form-dialog.component.scss'],
})
export class SupplierFormDialogComponent implements OnInit {
  private readonly directory = inject(SupplierDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly supplierId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<SupplierFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly activeTab = signal<SupplierFormTab>('identity');
  protected readonly taxTypes = SUPPLIER_TAX_TYPES;
  protected readonly contactTypes = SUPPLIER_CONTACT_TYPES;

  protected readonly isEdit = () => this.supplierId() !== null;

  ngOnInit(): void {
    const id = this.supplierId();
    if (id === null) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          corporateName: detail.corporateName,
          tradeName: detail.tradeName ?? '',
          type: detail.type,
          document: detail.document ?? '',
          stateRegistration: detail.stateRegistration ?? '',
          taxType: String(detail.taxType),
          status: String(detail.status),
          street: detail.address?.street ?? '',
          number: detail.address?.number ?? '',
          complement: detail.address?.complement ?? '',
          district: detail.address?.district ?? '',
          zipCode: detail.address?.zipCode ?? '',
          city: detail.address?.city ?? '',
          state: detail.address?.state ?? '',
          country: detail.address?.country ?? '',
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
            ? 'Sem permissão para consultar fornecedores.'
            : 'Não foi possível carregar o fornecedor. Tente novamente.',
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

  protected selectTab(tab: SupplierFormTab): void {
    this.activeTab.set(tab);
  }

  protected updateField(field: Exclude<keyof SupplierFormState, 'contacts'>, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }
    this.clearFieldError(field);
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
      contacts: current.contacts.filter((_, position) => position !== index),
    }));
  }

  protected updateContact(index: number, field: keyof ContactForm, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLSelectElement)) {
      return;
    }

    this.form.update((current) => ({
      ...current,
      contacts: current.contacts.map((contact, position) =>
        position === index ? { ...contact, [field]: target.value } : contact,
      ),
    }));
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.supplierId();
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

  private buildRequest(): SupplierWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const corporateName = current.corporateName.trim();
    if (corporateName.length === 0) {
      errors['corporateName'] = 'Informe a razão social.';
    } else if (corporateName.length > 70) {
      errors['corporateName'] = 'A razão social deve ter no máximo 70 caracteres.';
    }

    if (current.tradeName.trim().length > 70) {
      errors['tradeName'] = 'O nome fantasia deve ter no máximo 70 caracteres.';
    }

    if (current.document.trim().length > 20) {
      errors['document'] = 'O documento deve ter no máximo 20 caracteres.';
    }

    if (current.stateRegistration.trim().length > 20) {
      errors['stateRegistration'] = 'A inscrição estadual deve ter no máximo 20 caracteres.';
    }

    if (!this.taxTypes.some((item) => String(item.value) === current.taxType)) {
      errors['taxType'] = 'Tipo fiscal inválido.';
    }

    const address = this.buildAddress(current, errors);
    if (!this.isEdit() && address === null) {
      errors['address.street'] = 'O endereço é obrigatório.';
    }

    const contacts = this.buildContacts(current.contacts, errors);

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      this.showTabForFirstError(Object.keys(errors));
      return null;
    }

    return {
      corporateName,
      tradeName: current.tradeName.trim() || null,
      type: current.type === 'F' ? 'F' : 'J',
      document: current.document.trim() || null,
      stateRegistration: current.stateRegistration.trim() || null,
      taxType: Number(current.taxType),
      status: Number(current.status),
      address,
      contacts,
    };
  }

  private buildAddress(
    current: SupplierFormState,
    errors: Record<string, string>,
  ): SupplierAddressRequest | null {
    const street = current.street.trim();
    if (street.length === 0) {
      return null;
    }

    if (street.length > 90) {
      errors['address.street'] = 'O endereço deve ter no máximo 90 caracteres.';
    }

    const limits: readonly [keyof SupplierFormState, string, number][] = [
      ['number', 'address.number', 20],
      ['complement', 'address.complement', 40],
      ['district', 'address.district', 75],
      ['zipCode', 'address.zipCode', 9],
      ['city', 'address.city', 65],
      ['state', 'address.state', 2],
      ['country', 'address.country', 30],
    ];
    for (const [field, key, limit] of limits) {
      const value = String(current[field]).trim();
      if (value.length > limit) {
        errors[key] = `O campo deve ter no máximo ${limit} caracteres.`;
      }
    }

    return {
      street,
      number: current.number.trim() || null,
      complement: current.complement.trim() || null,
      district: current.district.trim() || null,
      zipCode: current.zipCode.trim() || null,
      city: current.city.trim() || null,
      state: current.state.trim() ? current.state.trim().toUpperCase() : null,
      country: current.country.trim() || null,
      ibge: null,
      reference: null,
    };
  }

  private buildContacts(
    contacts: readonly ContactForm[],
    errors: Record<string, string>,
  ): SupplierContactRequest[] {
    return contacts.map((contact, index) => {
      const type = Number(contact.type);
      const description1 = contact.description1.trim();
      const description2 = contact.description2.trim();
      const prefix = `contacts[${index}]`;

      if (!Number.isInteger(type) || type < 1 || type > 9) {
        errors[`${prefix}.type`] = 'Tipo de contato inválido.';
      }

      if (description1.length === 0) {
        errors[`${prefix}.description1`] = 'Informe a descrição do contato.';
      } else if (description1.length > 100) {
        errors[`${prefix}.description1`] = 'A descrição deve ter no máximo 100 caracteres.';
      } else if (type === 6 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(description1)) {
        errors[`${prefix}.description1`] = 'Informe um e-mail válido.';
      }

      if (description2.length > 100) {
        errors[`${prefix}.description2`] = 'A descrição deve ter no máximo 100 caracteres.';
      }

      return {
        type: Number.isInteger(type) ? type : 0,
        description1: description1 || null,
        description2: description2 || null,
      };
    });
  }

  private showTabForFirstError(fields: readonly string[]): void {
    for (const key of fields) {
      if (key.startsWith('contacts')) {
        this.activeTab.set('contacts');
        return;
      }

      if (key.startsWith('address')) {
        this.activeTab.set('address');
        return;
      }

      if (identityFields.has(key)) {
        this.activeTab.set('identity');
        return;
      }
    }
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
              fieldErrors[key] = 'Valor inválido.';
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            this.showTabForFirstError(Object.keys(fieldErrors));
            return;
          }
        }

        if (body?.error === 'SUPPLIER_REFERENCE_MISSING') {
          this.formError.set('Referência não encontrada.');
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
        this.formError.set('Sem permissão para salvar fornecedores.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Fornecedor não encontrado.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar o fornecedor: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o fornecedor. Tente novamente.');
  }
}
