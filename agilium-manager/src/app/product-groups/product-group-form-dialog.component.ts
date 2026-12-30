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
  PRODUCT_GROUP_NAME_MAX_LENGTH,
  ProductGroupWriteRequest,
} from './product-group-directory.models';
import { ProductGroupDirectoryService } from './product-group-directory.service';

@Component({
  selector: 'app-product-group-form-dialog',
  templateUrl: './product-group-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class ProductGroupFormDialogComponent implements OnInit {
  private readonly directory = inject(ProductGroupDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly groupId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly name = signal('');
  protected readonly status = signal('1');

  protected readonly isEdit = () => this.groupId() !== null;
  protected readonly nameMaxLength = PRODUCT_GROUP_NAME_MAX_LENGTH;

  ngOnInit(): void {
    const id = this.groupId();
    if (id !== null) {
      this.loading.set(true);
      this.loadError.set(null);
      this.directory.getById(id).subscribe({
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
              ? 'Sem permissão para consultar grupos de produtos.'
              : 'Não foi possível carregar o grupo. Tente novamente.',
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
    const name = this.name().trim();
    const errors: Record<string, string> = {};
    if (name.length === 0) {
      errors['name'] = 'Informe o nome do grupo.';
    } else if (name.length > PRODUCT_GROUP_NAME_MAX_LENGTH) {
      errors['name'] = `O nome deve ter no máximo ${PRODUCT_GROUP_NAME_MAX_LENGTH} caracteres.`;
    }

    this.fieldErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.formError.set('Corrija os campos destacados.');
      return;
    }

    const request: ProductGroupWriteRequest = { name, status: Number(this.status()) };
    const id = this.groupId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ = id === null ? this.directory.create(request) : this.directory.update(id, request);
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
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const fieldErrors = body?.errors ?? {};
        if (fieldErrors['name']) {
          this.fieldErrors.set({
            name: `Informe o nome do grupo com até ${PRODUCT_GROUP_NAME_MAX_LENGTH} caracteres.`,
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
        this.formError.set('Sem permissão para salvar grupos de produtos.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Grupo não encontrado.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar o grupo: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o grupo. Tente novamente.');
  }
}
