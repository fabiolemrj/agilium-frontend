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
  UNIT_DESCRIPTION_MAX_LENGTH,
  UNIT_SIGLA_MAX_LENGTH,
  UnitWriteRequest,
} from './unit-directory.models';
import { UnitDirectoryService } from './unit-directory.service';

interface UnitFormState {
  sigla: string;
  description: string;
  status: string;
}

function emptyForm(): UnitFormState {
  return { sigla: '', description: '', status: '1' };
}

const knownServerFields = new Set(['sigla', 'description', 'status']);

@Component({
  selector: 'app-unit-form-dialog',
  templateUrl: './unit-form-dialog.component.html',
  styleUrl: '../shared/form-dialog.scss',
})
export class UnitFormDialogComponent implements OnInit {
  private readonly directory = inject(UnitDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly unitId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<UnitFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected readonly isEdit = () => this.unitId() !== null;

  ngOnInit(): void {
    const id = this.unitId();
    if (id === null) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          sigla: detail.sigla,
          description: detail.description,
          status: String(detail.status),
        });
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar unidades.'
            : 'Não foi possível carregar a unidade. Tente novamente.',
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

  protected updateField(field: keyof UnitFormState, event: Event): void {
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

    const id = this.unitId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ = id === null ? this.directory.create(payload) : this.directory.update(id, payload);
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

  private buildRequest(): UnitWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    const sigla = current.sigla.trim().toUpperCase();
    if (sigla.length === 0) {
      errors['sigla'] = 'Informe a sigla.';
    } else if (sigla.length > UNIT_SIGLA_MAX_LENGTH) {
      errors['sigla'] = `A sigla deve ter no máximo ${UNIT_SIGLA_MAX_LENGTH} caracteres.`;
    }

    const description = current.description.trim();
    if (description.length === 0) {
      errors['description'] = 'Informe a descrição.';
    } else if (description.length > UNIT_DESCRIPTION_MAX_LENGTH) {
      errors['description'] =
        `A descrição deve ter no máximo ${UNIT_DESCRIPTION_MAX_LENGTH} caracteres.`;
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
      sigla,
      description,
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
        this.formError.set('Sem permissão para salvar unidades.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Unidade não encontrada.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        this.formError.set(
          code === 'UNIT_SIGLA_IN_USE'
            ? 'Já existe uma unidade com esta sigla.'
            : 'Não foi possível salvar a unidade: registro em uso.',
        );
        return;
      }
    }

    this.formError.set('Não foi possível salvar a unidade. Tente novamente.');
  }
}
