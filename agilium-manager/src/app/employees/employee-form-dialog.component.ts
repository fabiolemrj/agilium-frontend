import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  EMPLOYEE_CITY_MAX_LENGTH,
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_COMPLEMENT_MAX_LENGTH,
  EMPLOYEE_COUNTRY_MAX_LENGTH,
  EMPLOYEE_CPF_MAX_LENGTH,
  EMPLOYEE_DISTRICT_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  EMPLOYEE_NUMBER_MAX_LENGTH,
  EMPLOYEE_REFERENCE_MAX_LENGTH,
  EMPLOYEE_RFID_MAX_LENGTH,
  EMPLOYEE_RG_MAX_LENGTH,
  EMPLOYEE_ROLES,
  EMPLOYEE_SHIFTS,
  EMPLOYEE_STATE_MAX_LENGTH,
  EMPLOYEE_STATUSES,
  EMPLOYEE_STREET_MAX_LENGTH,
  EMPLOYEE_ZIP_CODE_MAX_LENGTH,
  EmployeeAddressWriteRequest,
  EmployeeUserReference,
  EmployeeWriteRequest,
} from './employee-directory.models';
import { EmployeeDirectoryService } from './employee-directory.service';

interface EmployeeFormState {
  code: string;
  name: string;
  status: string;
  shift: string;
  nightShift: string;
  role: string;
  cpf: string;
  rg: string;
  hiredAt: string;
  dismissedAt: string;
  rfidCode: string;
  userId: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  zipCode: string;
  city: string;
  state: string;
  country: string;
  reference: string;
}

type EmployeeFormField = keyof EmployeeFormState;
type EmployeeFormTab = 'general' | 'access' | 'address';

const generalFields = new Set<EmployeeFormField>([
  'code',
  'name',
  'status',
  'shift',
  'nightShift',
  'role',
  'cpf',
  'rg',
  'hiredAt',
  'dismissedAt',
  'rfidCode',
]);

const addressFields = new Set<EmployeeFormField>([
  'street',
  'number',
  'complement',
  'district',
  'zipCode',
  'city',
  'state',
  'country',
  'reference',
]);

const serverFieldMap: Record<string, EmployeeFormField> = {
  code: 'code',
  name: 'name',
  status: 'status',
  shift: 'shift',
  nightShift: 'nightShift',
  role: 'role',
  cpf: 'cpf',
  rg: 'rg',
  hiredAt: 'hiredAt',
  dismissedAt: 'dismissedAt',
  rfidCode: 'rfidCode',
  userId: 'userId',
  'address.street': 'street',
  'address.number': 'number',
  'address.complement': 'complement',
  'address.district': 'district',
  'address.zipCode': 'zipCode',
  'address.city': 'city',
  'address.state': 'state',
  'address.country': 'country',
  'address.reference': 'reference',
};

function emptyForm(): EmployeeFormState {
  return {
    code: '',
    name: '',
    status: '1',
    shift: '1',
    nightShift: '0',
    role: '1',
    cpf: '',
    rg: '',
    hiredAt: '',
    dismissedAt: '',
    rfidCode: '',
    userId: '',
    street: '',
    number: '',
    complement: '',
    district: '',
    zipCode: '',
    city: '',
    state: '',
    country: '',
    reference: '',
  };
}

@Component({
  selector: 'app-employee-form-dialog',
  templateUrl: './employee-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './employee-form-dialog.component.scss'],
})
export class EmployeeFormDialogComponent implements OnInit {
  private readonly directory = inject(EmployeeDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly employeeId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<EmployeeFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<EmployeeFormField, string>>>({});
  protected readonly users = signal<EmployeeUserReference[]>([]);
  protected readonly userNameFallback = signal('');
  protected readonly lookupsUnavailable = signal(false);
  protected readonly activeTab = signal<EmployeeFormTab>('general');
  protected readonly ibge = signal<number | null>(null);

  protected readonly statuses = EMPLOYEE_STATUSES;
  protected readonly shifts = EMPLOYEE_SHIFTS;
  protected readonly roles = EMPLOYEE_ROLES;
  protected readonly codeMaxLength = EMPLOYEE_CODE_MAX_LENGTH;
  protected readonly nameMaxLength = EMPLOYEE_NAME_MAX_LENGTH;
  protected readonly cpfMaxLength = EMPLOYEE_CPF_MAX_LENGTH;
  protected readonly rgMaxLength = EMPLOYEE_RG_MAX_LENGTH;
  protected readonly rfidMaxLength = EMPLOYEE_RFID_MAX_LENGTH;
  protected readonly streetMaxLength = EMPLOYEE_STREET_MAX_LENGTH;
  protected readonly numberMaxLength = EMPLOYEE_NUMBER_MAX_LENGTH;
  protected readonly complementMaxLength = EMPLOYEE_COMPLEMENT_MAX_LENGTH;
  protected readonly districtMaxLength = EMPLOYEE_DISTRICT_MAX_LENGTH;
  protected readonly zipCodeMaxLength = EMPLOYEE_ZIP_CODE_MAX_LENGTH;
  protected readonly cityMaxLength = EMPLOYEE_CITY_MAX_LENGTH;
  protected readonly stateMaxLength = EMPLOYEE_STATE_MAX_LENGTH;
  protected readonly countryMaxLength = EMPLOYEE_COUNTRY_MAX_LENGTH;
  protected readonly referenceMaxLength = EMPLOYEE_REFERENCE_MAX_LENGTH;

  protected readonly userOptions = computed<EmployeeUserReference[]>(() => {
    const options = [...this.users()];
    const userId = this.form().userId;
    if (userId.length > 0 && !options.some((item) => item.id === userId)) {
      options.push({
        id: userId,
        userName: this.userNameFallback() || userId,
        name: this.userNameFallback() || userId,
      });
    }

    return options;
  });

  protected readonly isEdit = () => this.employeeId() !== null;

  ngOnInit(): void {
    const id = this.employeeId();
    this.loadLookups(id);
    if (id === null) {
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          code: detail.code,
          name: detail.name,
          status: String(detail.status),
          shift: detail.shift === 2 ? '2' : '1',
          nightShift: detail.nightShift === 1 ? '1' : '0',
          role: detail.role === 2 ? '2' : '1',
          cpf: detail.cpf ?? '',
          rg: detail.rg ?? '',
          hiredAt: detail.hiredAt ?? '',
          dismissedAt: detail.dismissedAt ?? '',
          rfidCode: detail.rfidCode ?? '',
          userId: detail.userId ?? '',
          street: detail.address?.street ?? '',
          number: detail.address?.number ?? '',
          complement: detail.address?.complement ?? '',
          district: detail.address?.district ?? '',
          zipCode: detail.address?.zipCode ?? '',
          city: detail.address?.city ?? '',
          state: detail.address?.state ?? '',
          country: detail.address?.country ?? '',
          reference: detail.address?.reference ?? '',
        });
        this.userNameFallback.set(detail.userName ?? '');
        this.ibge.set(detail.address?.ibge ?? null);
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar funcionários.'
            : 'Não foi possível carregar o funcionário. Tente novamente.',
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

  protected selectTab(tab: EmployeeFormTab): void {
    this.activeTab.set(tab);
  }

  protected updateField(field: EmployeeFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }

    this.clearFieldError(field);
  }

  protected toggleNightShift(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const value = target.checked ? '1' : '0';
      this.form.update((current) => ({ ...current, nightShift: value }));
    }

    this.clearFieldError('nightShift');
  }

  protected fieldError(field: EmployeeFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.employeeId();
    this.saving.set(true);
    this.formError.set(null);
    this.fieldErrors.set({});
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

  private loadLookups(employeeId: string | null): void {
    this.directory.getLookups(employeeId).subscribe({
      next: (lookups) => {
        this.users.set(lookups.users ?? []);
        this.lookupsUnavailable.set(false);
      },
      error: () => {
        this.users.set([]);
        this.lookupsUnavailable.set(true);
      },
    });
  }

  private buildRequest(): EmployeeWriteRequest | null {
    const current = this.form();
    const errors: Partial<Record<EmployeeFormField, string>> = {};

    const name = current.name.trim();
    if (name.length === 0) {
      errors.name = 'Informe o nome do funcionário.';
    } else if (name.length > EMPLOYEE_NAME_MAX_LENGTH) {
      errors.name = `O nome deve ter no máximo ${EMPLOYEE_NAME_MAX_LENGTH} caracteres.`;
    }

    const code = current.code.trim();
    if (code.length > 0 && !/^\d{1,6}$/.test(code)) {
      errors.code = `O código deve ter até ${EMPLOYEE_CODE_MAX_LENGTH} dígitos numéricos.`;
    }

    if (!EMPLOYEE_STATUSES.some((item) => String(item.value) === current.status)) {
      errors.status = 'Situação inválida.';
    }

    if (!EMPLOYEE_SHIFTS.some((item) => String(item.value) === current.shift)) {
      errors.shift = 'Turno inválido.';
    }

    if (current.nightShift !== '0' && current.nightShift !== '1') {
      errors.nightShift = 'Valor inválido para o turno noturno.';
    }

    if (!EMPLOYEE_ROLES.some((item) => String(item.value) === current.role)) {
      errors.role = 'Tipo de funcionário inválido.';
    }

    const cpf = current.cpf.trim();
    if (cpf.length > EMPLOYEE_CPF_MAX_LENGTH) {
      errors.cpf = `O CPF deve ter no máximo ${EMPLOYEE_CPF_MAX_LENGTH} caracteres.`;
    }

    const rg = current.rg.trim();
    if (rg.length > EMPLOYEE_RG_MAX_LENGTH) {
      errors.rg = `O RG deve ter no máximo ${EMPLOYEE_RG_MAX_LENGTH} caracteres.`;
    }

    const rfidCode = current.rfidCode.trim();
    if (rfidCode.length > EMPLOYEE_RFID_MAX_LENGTH) {
      errors.rfidCode = `O código RFID deve ter no máximo ${EMPLOYEE_RFID_MAX_LENGTH} caracteres.`;
    }

    if (current.hiredAt.length > 0 && current.dismissedAt.length > 0 && current.dismissedAt < current.hiredAt) {
      errors.dismissedAt = 'A data de demissão não pode ser anterior à data de admissão.';
    }

    const address = this.buildAddress(current, errors);

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      const firstField = Object.keys(errors)[0] as EmployeeFormField;
      this.activeTab.set(
        addressFields.has(firstField) ? 'address' : generalFields.has(firstField) ? 'general' : 'access',
      );
      return null;
    }

    return {
      code: code.length > 0 ? code : null,
      name,
      status: Number(current.status),
      shift: Number(current.shift),
      nightShift: Number(current.nightShift),
      role: Number(current.role),
      cpf: cpf.length > 0 ? cpf : null,
      rg: rg.length > 0 ? rg : null,
      hiredAt: current.hiredAt.length > 0 ? current.hiredAt : null,
      dismissedAt: current.dismissedAt.length > 0 ? current.dismissedAt : null,
      rfidCode: rfidCode.length > 0 ? rfidCode : null,
      userId: current.userId.length > 0 ? current.userId : null,
      address,
    };
  }

  private buildAddress(
    current: EmployeeFormState,
    errors: Partial<Record<EmployeeFormField, string>>,
  ): EmployeeAddressWriteRequest | null {
    const street = current.street.trim();
    const number = current.number.trim();
    const complement = current.complement.trim();
    const district = current.district.trim();
    const zipCode = current.zipCode.trim();
    const city = current.city.trim();
    const state = current.state.trim();
    const country = current.country.trim();
    const reference = current.reference.trim();
    const hasAnyValue = [
      street,
      number,
      complement,
      district,
      zipCode,
      city,
      state,
      country,
      reference,
    ].some((value) => value.length > 0);

    if (!hasAnyValue) {
      return null;
    }

    if (street.length === 0) {
      errors.street = 'Informe o endereço (rua).';
    } else if (street.length > EMPLOYEE_STREET_MAX_LENGTH) {
      errors.street = `O endereço deve ter no máximo ${EMPLOYEE_STREET_MAX_LENGTH} caracteres.`;
    }

    if (number.length > EMPLOYEE_NUMBER_MAX_LENGTH) {
      errors.number = `O número deve ter no máximo ${EMPLOYEE_NUMBER_MAX_LENGTH} caracteres.`;
    }

    if (complement.length > EMPLOYEE_COMPLEMENT_MAX_LENGTH) {
      errors.complement =
        `O complemento deve ter no máximo ${EMPLOYEE_COMPLEMENT_MAX_LENGTH} caracteres.`;
    }

    if (district.length > EMPLOYEE_DISTRICT_MAX_LENGTH) {
      errors.district = `O bairro deve ter no máximo ${EMPLOYEE_DISTRICT_MAX_LENGTH} caracteres.`;
    }

    if (zipCode.length > EMPLOYEE_ZIP_CODE_MAX_LENGTH) {
      errors.zipCode = `O CEP deve ter no máximo ${EMPLOYEE_ZIP_CODE_MAX_LENGTH} caracteres.`;
    }

    if (city.length > EMPLOYEE_CITY_MAX_LENGTH) {
      errors.city = `A cidade deve ter no máximo ${EMPLOYEE_CITY_MAX_LENGTH} caracteres.`;
    }

    if (state.length > EMPLOYEE_STATE_MAX_LENGTH) {
      errors.state = `A UF deve ter no máximo ${EMPLOYEE_STATE_MAX_LENGTH} caracteres.`;
    }

    if (country.length > EMPLOYEE_COUNTRY_MAX_LENGTH) {
      errors.country = `O país deve ter no máximo ${EMPLOYEE_COUNTRY_MAX_LENGTH} caracteres.`;
    }

    if (reference.length > EMPLOYEE_REFERENCE_MAX_LENGTH) {
      errors.reference =
        `A referência deve ter no máximo ${EMPLOYEE_REFERENCE_MAX_LENGTH} caracteres.`;
    }

    return {
      street,
      number: number.length > 0 ? number : null,
      complement: complement.length > 0 ? complement : null,
      district: district.length > 0 ? district : null,
      zipCode: zipCode.length > 0 ? zipCode : null,
      city: city.length > 0 ? city : null,
      state: state.length > 0 ? state : null,
      country: country.length > 0 ? country : null,
      ibge: this.ibge(),
      reference: reference.length > 0 ? reference : null,
    };
  }

  private clearFieldError(field: EmployeeFormField): void {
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
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const serverErrors = body?.errors ?? {};
        const fieldErrors: Partial<Record<EmployeeFormField, string>> = {};
        for (const key of Object.keys(serverErrors)) {
          const mapped = serverFieldMap[key];
          if (mapped) {
            fieldErrors[mapped] = 'Valor inválido.';
          }
        }

        if (Object.keys(fieldErrors).length > 0) {
          this.fieldErrors.set(fieldErrors);
          this.formError.set('Corrija os campos destacados.');
          const firstField = Object.keys(fieldErrors)[0] as EmployeeFormField;
          this.activeTab.set(
            addressFields.has(firstField)
              ? 'address'
              : generalFields.has(firstField)
                ? 'general'
                : 'access',
          );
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
        this.formError.set('Sem permissão para salvar funcionários.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Funcionário não encontrado.');
        return;
      }

      if (error.status === 409) {
        if (body?.error === 'EMPLOYEE_CODE_IN_USE') {
          this.fieldErrors.set({ code: 'Já existe um funcionário com este código.' });
          this.formError.set('Corrija os campos destacados.');
          this.activeTab.set('general');
          return;
        }

        if (body?.error === 'EMPLOYEE_USER_IN_USE') {
          this.fieldErrors.set({
            userId: 'Este usuário de acesso já está vinculado a outro funcionário.',
          });
          this.formError.set('Corrija os campos destacados.');
          this.activeTab.set('access');
          return;
        }

        this.formError.set('Não foi possível salvar o funcionário: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o funcionário. Tente novamente.');
  }
}
