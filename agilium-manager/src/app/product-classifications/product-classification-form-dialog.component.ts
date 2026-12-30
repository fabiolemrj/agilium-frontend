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
  ProductClassificationKind,
  ProductClassificationWriteRequest,
  productClassificationConfig,
} from './product-classification.models';
import { ProductClassificationService } from './product-classification.service';

@Component({
  selector: 'app-product-classification-form-dialog',
  templateUrl: './product-classification-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class ProductClassificationFormDialogComponent implements OnInit {
  private readonly directory = inject(ProductClassificationService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly kind = input.required<ProductClassificationKind>();
  readonly itemId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly config = computed(() => productClassificationConfig(this.kind()));
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly name = signal('');
  protected readonly status = signal('1');

  protected readonly isEdit = () => this.itemId() !== null;

  ngOnInit(): void {
    const id = this.itemId();
    if (id !== null) {
      this.loading.set(true);
      this.loadError.set(null);
      this.directory.getById(this.kind(), id).subscribe({
        next: (detail) => {
          this.loading.set(false);
          this.name.set(detail.name);
          this.status.set(String(detail.status));
          queueMicrotask(() => this.dialog()?.nativeElement.focus());
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.loadError.set(
            error instanceof HttpErrorResponse && error.status === 403
              ? `Sem permissão para consultar ${this.config().plural}.`
              : 'Não foi possível carregar o registro. Tente novamente.',
          );
        },
      });
      return;
    }

    queueMicrotask(() => this.dialog()?.nativeElement.focus());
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

  protected updateName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.name.set(event.target.value);
      this.clearFieldError('name');
    }
  }

  protected updateStatus(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.status.set(event.target.value);
      this.clearFieldError('status');
    }
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const config = this.config();
    const name = this.name().trim();
    const errors: Record<string, string> = {};
    if (name.length === 0) {
      errors['name'] = 'Informe o nome.';
    } else if (name.length > config.nameMaxLength) {
      errors['name'] = `O nome deve ter no máximo ${config.nameMaxLength} caracteres.`;
    }

    this.fieldErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.formError.set('Corrija os campos destacados.');
      return;
    }

    const request: ProductClassificationWriteRequest = { name, status: Number(this.status()) };
    const id = this.itemId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null
        ? this.directory.create(this.kind(), request)
        : this.directory.update(this.kind(), id, request);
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

  private clearFieldError(field: string): void {
    const current = this.fieldErrors();
    if (!current[field]) {
      return;
    }

    const next = { ...current };
    delete next[field];
    this.fieldErrors.set(next);
  }

  private applyServerError(error: unknown): void {
    const config = this.config();
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const fieldErrors = body?.errors ?? {};
        if (fieldErrors['name']) {
          this.fieldErrors.set({
            name: `Informe o nome com até ${config.nameMaxLength} caracteres.`,
          });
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
        this.formError.set(`Sem permissão para salvar ${config.plural}.`);
        return;
      }

      if (error.status === 404) {
        this.formError.set('Registro não encontrado.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar. Tente novamente.');
  }
}
