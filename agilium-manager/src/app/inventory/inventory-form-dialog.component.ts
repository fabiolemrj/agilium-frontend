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
  INVENTORY_CAPACITY_MAX,
  INVENTORY_DESCRIPTION_MAX_LENGTH,
  INVENTORY_TYPES,
  InventoryWriteRequest,
} from './inventory-directory.models';
import { InventoryDirectoryService } from './inventory-directory.service';

interface InventoryFormState {
  description: string;
  type: string;
  capacity: string;
  status: string;
}

function emptyForm(): InventoryFormState {
  return { description: '', type: '1', capacity: '0', status: '1' };
}

const knownServerFields = new Set(['description', 'type', 'capacity', 'status']);

@Component({
  selector: 'app-inventory-form-dialog',
  templateUrl: './inventory-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class InventoryFormDialogComponent implements OnInit {
  private readonly directory = inject(InventoryDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly stockId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<InventoryFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly types = INVENTORY_TYPES;

  protected readonly isEdit = () => this.stockId() !== null;
  protected readonly showsCapacity = () => this.form().type === '1';

  ngOnInit(): void {
    const id = this.stockId();
    if (id === null) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          description: detail.description,
          type: String(detail.type),
          capacity: String(detail.capacity),
          status: String(detail.status),
        });
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar estoques.'
            : 'Não foi possível carregar o estoque. Tente novamente.',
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

  protected updateField(field: keyof InventoryFormState, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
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

    const id = this.stockId();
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

  private buildRequest(): InventoryWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const description = current.description.trim();
    if (description.length === 0) {
      errors['description'] = 'Informe a descrição.';
    } else if (description.length > INVENTORY_DESCRIPTION_MAX_LENGTH) {
      errors['description'] =
        `A descrição deve ter no máximo ${INVENTORY_DESCRIPTION_MAX_LENGTH} caracteres.`;
    }

    if (!this.types.some((item) => String(item.value) === current.type)) {
      errors['type'] = 'Tipo de estoque inválido.';
    }

    const capacity = this.parseCapacity(current.capacity);
    if (capacity === null) {
      errors['capacity'] =
        `Informe uma capacidade entre 0 e ${INVENTORY_CAPACITY_MAX.toLocaleString('pt-BR')}.`;
    }

    if (current.status !== '1' && current.status !== '0') {
      errors['status'] = 'Situação inválida.';
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      description,
      type: Number(current.type),
      capacity: capacity ?? 0,
      status: Number(current.status),
    };
  }

  private parseCapacity(value: string): number | null {
    const normalized = value.trim().replace(',', '.');
    if (normalized.length === 0) {
      return 0;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > INVENTORY_CAPACITY_MAX) {
      return null;
    }

    return parsed;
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
        this.formError.set('Sem permissão para salvar estoques.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Estoque não encontrado.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar o estoque: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o estoque. Tente novamente.');
  }
}
