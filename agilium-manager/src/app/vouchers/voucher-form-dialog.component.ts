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
  VOUCHER_CLIENT_OPTION_LIMIT,
  VOUCHER_CODE_MAX_LENGTH,
  VOUCHER_DEFAULT_TYPE,
  VOUCHER_TYPES,
  VOUCHER_VALUE_MAX,
  VoucherClientOption,
  VoucherWriteRequest,
  voucherStatusLabel,
} from './voucher.models';
import { VoucherService } from './voucher.service';

interface VoucherFormState {
  code: string;
  type: string;
  clientId: string;
  value: string;
}

function emptyForm(): VoucherFormState {
  return {
    code: '',
    type: String(VOUCHER_DEFAULT_TYPE),
    clientId: '',
    value: '0',
  };
}

const knownServerFields = new Set(['clientId', 'code', 'type', 'value']);

@Component({
  selector: 'app-voucher-form-dialog',
  templateUrl: './voucher-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './voucher-form-dialog.component.scss'],
})
export class VoucherFormDialogComponent implements OnInit {
  private readonly service = inject(VoucherService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly voucherId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<VoucherFormState>(emptyForm());
  protected readonly clients = signal<VoucherClientOption[]>([]);
  protected readonly clientSearch = signal('');
  protected readonly searchingClients = signal(false);
  protected readonly voucherStatus = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly types = VOUCHER_TYPES;
  protected readonly codeMaxLength = VOUCHER_CODE_MAX_LENGTH;
  protected readonly clientOptionLimit = VOUCHER_CLIENT_OPTION_LIMIT;

  protected readonly isEdit = () => this.voucherId() !== null;
  protected readonly statusLabel = () => {
    const status = this.voucherStatus();
    return status === null ? '—' : voucherStatusLabel(status);
  };

  ngOnInit(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const id = this.voucherId();

    this.service.searchClients('').subscribe({
      next: (clients) => {
        this.clients.set(clients);
        if (id === null) {
          this.loading.set(false);
          queueMicrotask(() => this.dialog()?.nativeElement.focus());
          return;
        }

        this.loadDetail(id);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(this.loadErrorMessage(error));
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

  protected updateField(field: keyof VoucherFormState, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }
    this.clearFieldError(field);
  }

  protected updateClientSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.clientSearch.set(input.value);
    }
  }

  protected submitClientSearch(event: Event): void {
    event.preventDefault();
    this.searchClients();
  }

  protected searchClients(): void {
    this.searchingClients.set(true);
    const selected = this.clients().find((client) => client.clientId === this.form().clientId);
    this.service.searchClients(this.clientSearch()).subscribe({
      next: (clients) => {
        this.searchingClients.set(false);
        const keepSelected =
          selected !== undefined
          && !clients.some((client) => client.clientId === selected.clientId);
        this.clients.set(keepSelected && selected ? [selected, ...clients] : clients);
      },
      error: () => {
        this.searchingClients.set(false);
        this.formError.set('Não foi possível buscar os clientes. Tente novamente.');
      },
    });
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

    const id = this.voucherId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null ? this.service.create(payload) : this.service.update(id, payload);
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

  private loadDetail(id: string): void {
    this.service.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.voucherStatus.set(detail.status);
        this.form.set({
          code: detail.code,
          type: String(detail.type),
          clientId: detail.clientId ?? '',
          value: String(detail.value),
        });
        if (
          detail.clientId &&
          !this.clients().some((client) => client.clientId === detail.clientId)
        ) {
          this.clients.update((list) => [
            {
              clientId: detail.clientId as string,
              name: detail.clientName ?? 'Cliente',
            },
            ...list,
          ]);
        }
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(this.loadErrorMessage(error));
      },
    });
  }

  private buildRequest(): VoucherWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const code = current.code.trim();
    if (code.length > 0 && !/^\d{1,6}$/.test(code)) {
      errors['code'] = 'O código do vale deve conter de 1 a 6 dígitos.';
    }

    if (!this.types.some((item) => String(item.value) === current.type)) {
      errors['type'] = 'Tipo de vale inválido.';
    }

    let value = 0;
    const rawValue = current.value.trim().replace(',', '.');
    if (rawValue.length === 0) {
      errors['value'] = 'Informe o valor do vale.';
    } else {
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed) || parsed < 0) {
        errors['value'] = 'O valor do vale deve ser maior ou igual a zero.';
      } else if (parsed > VOUCHER_VALUE_MAX) {
        errors['value'] = 'O valor do vale deve ser no máximo 99.999.999,99.';
      } else {
        value = Math.round(parsed * 100) / 100;
      }
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      clientId: current.clientId.length > 0 ? current.clientId : null,
      code: code.length > 0 ? code : null,
      type: Number(current.type),
      value,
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

  private loadErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para consultar vales.';
      }

      if (error.status === 404) {
        return 'Vale não encontrado.';
      }
    }

    return 'Não foi possível carregar o vale. Tente novamente.';
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) {
        const body = error.error as
          | { error?: string; errors?: Record<string, string[]> }
          | null;
        if (body?.error === 'VOUCHER_CLIENT_NOT_FOUND') {
          this.fieldErrors.set({ clientId: 'Cliente não encontrado ou inativo.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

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
            return;
          }
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 401) {
        this.formError.set('Sessão expirada. Entre novamente para salvar.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para salvar vales.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Vale não encontrado.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        switch (code) {
          case 'VOUCHER_NOT_ACTIVE':
            this.formError.set('Somente vales ativos podem ser alterados.');
            return;
          case 'VOUCHER_EXCHANGE_LOCKED':
            this.formError.set(
              'Vale troca só pode ser modificado através do módulo de devoluções.',
            );
            return;
          case 'VOUCHER_TYPE_NOT_EDITABLE':
            this.formError.set('O tipo do vale não pode ser alterado.');
            return;
          case 'VOUCHER_CODE_IN_USE':
            this.formError.set('Já existe um vale com este código.');
            return;
          default:
            this.formError.set(
              'Não foi possível salvar o vale: registro em uso ou conflitante.',
            );
            return;
        }
      }
    }

    this.formError.set('Não foi possível salvar o vale. Tente novamente.');
  }
}
