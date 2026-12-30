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
  CURRENCY_CHANGE_STATUSES,
  CURRENCY_CODE_MAX_LENGTH,
  CURRENCY_DEFAULT_BUTTON_COLOR,
  CURRENCY_DEFAULT_FONT_COLOR,
  CURRENCY_DOCUMENT_TYPES,
  CURRENCY_NAME_MAX_LENGTH,
  CURRENCY_SHORTCUT_KEYS,
  CURRENCY_STATUSES,
  CURRENCY_TYPES,
  CurrencyWriteRequest,
} from './currency-directory.models';
import { CurrencyDirectoryService } from './currency-directory.service';

interface CurrencyFormState {
  code: string;
  name: string;
  status: string;
  documentType: string;
  type: string;
  changeStatus: string;
  shortcutKey: string;
  rate: string;
  buttonColor: string;
  fontColor: string;
}

type CurrencyFormField = keyof CurrencyFormState;

const knownServerFields = new Set<string>([
  'code',
  'name',
  'status',
  'documentType',
  'type',
  'rate',
  'changeStatus',
  'shortcutKey',
  'buttonColor',
  'fontColor',
]);

function emptyForm(): CurrencyFormState {
  return {
    code: '',
    name: '',
    status: '1',
    documentType: '1',
    type: '1',
    changeStatus: '1',
    shortcutKey: '',
    rate: '',
    buttonColor: CURRENCY_DEFAULT_BUTTON_COLOR,
    fontColor: CURRENCY_DEFAULT_FONT_COLOR,
  };
}

@Component({
  selector: 'app-currency-form-dialog',
  templateUrl: './currency-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './currency-form-dialog.component.scss'],
})
export class CurrencyFormDialogComponent implements OnInit {
  private readonly directory = inject(CurrencyDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly currencyId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<CurrencyFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<CurrencyFormField, string>>>({});

  protected readonly statuses = CURRENCY_STATUSES;
  protected readonly documentTypes = CURRENCY_DOCUMENT_TYPES;
  protected readonly currencyTypes = CURRENCY_TYPES;
  protected readonly changeStatuses = CURRENCY_CHANGE_STATUSES;
  protected readonly shortcutKeys = CURRENCY_SHORTCUT_KEYS;
  protected readonly codeMaxLength = CURRENCY_CODE_MAX_LENGTH;
  protected readonly nameMaxLength = CURRENCY_NAME_MAX_LENGTH;

  protected readonly isEdit = () => this.currencyId() !== null;

  ngOnInit(): void {
    const id = this.currencyId();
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
          documentType: String(detail.documentType),
          type: String(detail.type),
          changeStatus: String(detail.changeStatus),
          shortcutKey: detail.shortcutKey ?? '',
          rate: detail.rate === null || detail.rate === undefined ? '' : String(detail.rate),
          buttonColor: detail.buttonColor || CURRENCY_DEFAULT_BUTTON_COLOR,
          fontColor: detail.fontColor || CURRENCY_DEFAULT_FONT_COLOR,
        });
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar moedas.'
            : 'Não foi possível carregar a moeda. Tente novamente.',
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

  protected updateField(field: CurrencyFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }

    this.clearFieldError(field);
  }

  protected fieldError(field: CurrencyFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.currencyId();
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

  private buildRequest(): CurrencyWriteRequest | null {
    const current = this.form();
    const errors: Partial<Record<CurrencyFormField, string>> = {};

    const name = current.name.trim();
    if (name.length === 0) {
      errors.name = 'Informe a descrição da moeda.';
    } else if (name.length > CURRENCY_NAME_MAX_LENGTH) {
      errors.name = `A descrição deve ter no máximo ${CURRENCY_NAME_MAX_LENGTH} caracteres.`;
    }

    const code = current.code.trim();
    if (code.length > 0 && !/^\d{1,6}$/.test(code)) {
      errors.code = `O código deve ter até ${CURRENCY_CODE_MAX_LENGTH} dígitos numéricos.`;
    }

    if (!CURRENCY_STATUSES.some((item) => String(item.value) === current.status)) {
      errors.status = 'Situação inválida.';
    }

    if (!CURRENCY_DOCUMENT_TYPES.some((item) => String(item.value) === current.documentType)) {
      errors.documentType = 'Tipo de documento fiscal inválido.';
    }

    if (!CURRENCY_TYPES.some((item) => String(item.value) === current.type)) {
      errors.type = 'Tipo de moeda inválido.';
    }

    if (!CURRENCY_CHANGE_STATUSES.some((item) => String(item.value) === current.changeStatus)) {
      errors.changeStatus = 'Situação de troco inválida.';
    }

    if (!CURRENCY_SHORTCUT_KEYS.includes(current.shortcutKey)) {
      errors.shortcutKey = 'Tecla de atalho inválida.';
    }

    let rate: number | null = null;
    const rateText = current.rate.trim().replace(',', '.');
    if (rateText.length > 0) {
      const parsed = Number(rateText);
      if (!Number.isFinite(parsed)) {
        errors.rate = 'Informe uma taxa numérica.';
      } else if (parsed < 0 || parsed > 100) {
        errors.rate = 'Informe uma taxa entre 0 e 100.';
      } else {
        rate = parsed;
      }
    }

    const buttonColor = this.normalizeColor(current.buttonColor, CURRENCY_DEFAULT_BUTTON_COLOR);
    const fontColor = this.normalizeColor(current.fontColor, CURRENCY_DEFAULT_FONT_COLOR);

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      code: code.length > 0 ? code : null,
      name,
      status: Number(current.status),
      documentType: Number(current.documentType),
      type: Number(current.type),
      rate,
      changeStatus: Number(current.changeStatus),
      shortcutKey: current.shortcutKey.length > 0 ? current.shortcutKey : null,
      buttonColor,
      fontColor,
    };
  }

  private normalizeColor(value: string, fallback: string): string {
    const trimmed = value.trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(trimmed) ? trimmed : fallback;
  }

  private clearFieldError(field: CurrencyFormField): void {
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
        | { error?: string; currency?: string | null; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const serverErrors = body?.errors ?? {};
        const fieldErrors: Partial<Record<CurrencyFormField, string>> = {};
        for (const key of Object.keys(serverErrors)) {
          if (knownServerFields.has(key)) {
            fieldErrors[key as CurrencyFormField] = 'Valor inválido.';
          }
        }

        if (Object.keys(fieldErrors).length > 0) {
          this.fieldErrors.set(fieldErrors);
          this.formError.set('Corrija os campos destacados.');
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
        this.formError.set('Sem permissão para salvar moedas.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Moeda não encontrada.');
        return;
      }

      if (error.status === 409) {
        if (body?.error === 'CURRENCY_CODE_IN_USE') {
          this.fieldErrors.set({ code: 'Já existe uma moeda com este código.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (body?.error === 'CURRENCY_SHORTCUT_IN_USE') {
          const shortcut = this.form().shortcutKey || 'informada';
          const owner = (body.currency ?? '').trim();
          this.fieldErrors.set({
            shortcutKey:
              owner.length > 0
                ? `A tecla de atalho ${shortcut} já está em uso pela moeda ${owner}`
                : 'A tecla de atalho informada já está em uso por outra moeda.',
          });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        this.formError.set('Não foi possível salvar a moeda: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a moeda. Tente novamente.');
  }
}
