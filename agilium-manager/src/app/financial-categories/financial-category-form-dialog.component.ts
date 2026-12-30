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
  FINANCIAL_CATEGORY_NAME_MAX_LENGTH,
  FinancialCategoryWriteRequest,
} from './financial-category.models';
import { FinancialCategoryService } from './financial-category.service';

interface FinancialCategoryFormState {
  name: string;
  status: string;
}

type FinancialCategoryFormField = keyof FinancialCategoryFormState;

const knownServerFields = new Set<string>(['name', 'status']);

function emptyForm(): FinancialCategoryFormState {
  return { name: '', status: '1' };
}

@Component({
  selector: 'app-financial-category-form-dialog',
  templateUrl: './financial-category-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class FinancialCategoryFormDialogComponent implements OnInit {
  private readonly directory = inject(FinancialCategoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly categoryId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<FinancialCategoryFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected readonly nameMaxLength = FINANCIAL_CATEGORY_NAME_MAX_LENGTH;
  protected readonly isEdit = () => this.categoryId() !== null;

  ngOnInit(): void {
    const id = this.categoryId();
    if (id === null) {
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({ name: detail.name, status: String(detail.status) });
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar categorias financeiras.'
            : 'Não foi possível carregar a categoria. Tente novamente.',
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

  protected updateField(field: FinancialCategoryFormField, event: Event): void {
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

    const id = this.categoryId();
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

  private buildRequest(): FinancialCategoryWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const name = current.name.trim();
    if (name.length === 0) {
      errors['name'] = 'Informe o nome da categoria.';
    } else if (name.length > FINANCIAL_CATEGORY_NAME_MAX_LENGTH) {
      errors['name'] =
        `O nome da categoria deve ter no máximo ${FINANCIAL_CATEGORY_NAME_MAX_LENGTH} caracteres.`;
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
      name,
      status: Number(current.status),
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
        this.formError.set('Sem permissão para salvar categorias financeiras.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Categoria não encontrada.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar a categoria: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a categoria. Tente novamente.');
  }
}
