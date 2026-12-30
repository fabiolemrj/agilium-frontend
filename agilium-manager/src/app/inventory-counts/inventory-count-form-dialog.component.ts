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
  INVENTORY_COUNT_ANALYSIS_TYPES,
  INVENTORY_COUNT_DESCRIPTION_MAX_LENGTH,
  INVENTORY_COUNT_OBSERVATION_MAX_LENGTH,
  InventoryCountStockOption,
  InventoryCountWriteRequest,
} from './inventory-count.models';
import { InventoryCountService } from './inventory-count.service';

interface InventoryCountFormState {
  description: string;
  stockId: string;
  date: string;
  analysisType: string;
  observation: string;
}

const knownServerFields = new Set([
  'description',
  'stockId',
  'date',
  'analysisType',
  'observation',
]);

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function emptyForm(): InventoryCountFormState {
  return {
    description: '',
    stockId: '',
    date: today(),
    analysisType: '1',
    observation: '',
  };
}

@Component({
  selector: 'app-inventory-count-form-dialog',
  templateUrl: './inventory-count-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class InventoryCountFormDialogComponent implements OnInit {
  private readonly service = inject(InventoryCountService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly countId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<InventoryCountFormState>(emptyForm());
  protected readonly stocks = signal<InventoryCountStockOption[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly analysisTypes = INVENTORY_COUNT_ANALYSIS_TYPES;
  protected readonly descriptionMaxLength = INVENTORY_COUNT_DESCRIPTION_MAX_LENGTH;
  protected readonly observationMaxLength = INVENTORY_COUNT_OBSERVATION_MAX_LENGTH;

  protected readonly isEdit = () => this.countId() !== null;

  ngOnInit(): void {
    this.loading.set(true);
    this.loadError.set(null);

    const id = this.countId();
    this.service.getLookups().subscribe({
      next: (lookups) => {
        this.stocks.set(lookups.stocks);
        this.form.update((current) => ({
          ...current,
          stockId: current.stockId || lookups.stocks[0]?.stockId || '',
        }));

        if (id === null) {
          this.loading.set(false);
          queueMicrotask(() => this.dialog()?.nativeElement.focus());
          return;
        }

        this.service.getById(id).subscribe({
          next: (detail) => {
            this.loading.set(false);
            this.form.set({
              description: detail.description,
              stockId: detail.stockId,
              date: detail.date ? detail.date.slice(0, 10) : '',
              analysisType: String(detail.analysisType),
              observation: detail.observation ?? '',
            });
            queueMicrotask(() => this.dialog()?.nativeElement.focus());
          },
          error: (error: unknown) => {
            this.loading.set(false);
            this.loadError.set(this.loadErrorMessage(error));
          },
        });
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

  protected updateField(field: keyof InventoryCountFormState, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement
      || target instanceof HTMLSelectElement
      || target instanceof HTMLTextAreaElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }

    this.clearFieldError(field);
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

    const id = this.countId();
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

  private buildRequest(): InventoryCountWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const description = current.description.trim();
    if (description.length === 0) {
      errors['description'] = 'Informe a descrição do inventário.';
    } else if (description.length > INVENTORY_COUNT_DESCRIPTION_MAX_LENGTH) {
      errors['description'] =
        `A descrição deve ter no máximo ${INVENTORY_COUNT_DESCRIPTION_MAX_LENGTH} caracteres.`;
    }

    if (current.stockId.trim().length === 0) {
      errors['stockId'] = 'Informe o estoque do inventário.';
    }

    const date = current.date.trim();
    if (date.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors['date'] = 'Informe uma data válida.';
    }

    if (!this.analysisTypes.some((item) => String(item.value) === current.analysisType)) {
      errors['analysisType'] = 'Tipo de apuração inválido.';
    }

    const observation = current.observation.trim();
    if (observation.length > INVENTORY_COUNT_OBSERVATION_MAX_LENGTH) {
      errors['observation'] =
        `A observação deve ter no máximo ${INVENTORY_COUNT_OBSERVATION_MAX_LENGTH} caracteres.`;
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      description,
      stockId: current.stockId,
      date: date.length > 0 ? date : null,
      analysisType: Number(current.analysisType),
      observation: observation.length > 0 ? observation : null,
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
        return 'Sem permissão para consultar inventários.';
      }

      if (error.status === 404) {
        return 'Inventário não encontrado.';
      }
    }

    return 'Não foi possível carregar o inventário. Tente novamente.';
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) {
        const body = error.error as
          | { error?: string; errors?: Record<string, string[]> }
          | null;
        if (body?.error === 'INVENTORY_COUNT_STOCK_NOT_FOUND') {
          this.fieldErrors.set({ stockId: 'Estoque não encontrado nesta empresa.' });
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
        this.formError.set('Sem permissão para salvar inventários.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Inventário não encontrado.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        this.formError.set(
          code === 'INVENTORY_COUNT_NOT_EDITABLE'
            ? 'Somente inventários abertos podem ser alterados.'
            : 'Não foi possível salvar o inventário: registro em uso ou duplicado.',
        );
        return;
      }
    }

    this.formError.set('Não foi possível salvar o inventário. Tente novamente.');
  }
}
