import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ProfileDirectoryService } from './profile-directory.service';

export type ProfileFormMode = 'create' | 'rename';

@Component({
  selector: 'app-profile-form-dialog',
  templateUrl: './profile-form-dialog.component.html',
  styleUrl: './profile-form-dialog.component.scss',
})
export class ProfileFormDialogComponent implements OnInit {
  private readonly directory = inject(ProfileDirectoryService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly descriptionInput = viewChild<ElementRef<HTMLInputElement>>('descriptionInput');

  readonly mode = input.required<ProfileFormMode>();
  readonly profileId = input<string | null>(null);
  readonly initialDescription = input('');
  readonly saved = output<{ mode: ProfileFormMode; id?: string; description: string }>();
  readonly cancelled = output<void>();

  protected readonly description = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const dialog = this.dialog();
      const input = this.descriptionInput();
      if (dialog) {
        (input?.nativeElement ?? dialog.nativeElement).focus();
        input?.nativeElement.select();
      }
    });
  }

  ngOnInit(): void {
    this.description.set(this.initialDescription());
  }

  protected title(): string {
    return this.mode() === 'create' ? 'Novo perfil' : 'Renomear perfil';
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

  protected updateDescription(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.description.set(target.value);
    }
    this.clearErrors();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const description = this.description().trim();
    if (description.length === 0) {
      this.showFieldError('Informe o nome do perfil.');
      return;
    }

    if (description.length > 50) {
      this.showFieldError('O nome do perfil deve ter no máximo 50 caracteres.');
      return;
    }

    this.saving.set(true);
    this.clearErrors();
    const mode = this.mode();
    const operation = mode === 'create'
      ? this.directory.create(description)
      : this.directory.rename(this.profileId() ?? '', description);
    operation.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.emit({ mode, id: result.id, description });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applyServerError(error, mode);
      },
    });
  }

  private applyServerError(error: unknown, mode: ProfileFormMode): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) {
        const body = error.error as { errors?: Record<string, string[]> } | null;
        if (body?.errors && 'description' in body.errors) {
          this.showFieldError('Nome do perfil inválido.');
          return;
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        if (code === 'PROFILE_PROTECTED') {
          this.formError.set('O perfil Administrador não pode ser alterado.');
          return;
        }

        if (code === 'PROFILE_DESCRIPTION_ALREADY_EXISTS') {
          this.showFieldError('Já existe um perfil com este nome.');
          return;
        }

        this.formError.set('Não foi possível salvar o perfil. Tente novamente.');
        return;
      }

      if (error.status === 403) {
        this.formError.set(
          mode === 'create'
            ? 'Sem permissão para criar perfis.'
            : 'Sem permissão para alterar perfis.',
        );
        return;
      }

      if (error.status === 404) {
        this.formError.set('Perfil não encontrado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o perfil. Tente novamente.');
  }

  private showFieldError(message: string): void {
    this.fieldError.set(message);
    this.formError.set('Corrija os campos destacados.');
    this.host.nativeElement.querySelector<HTMLElement>('#profile-form-description')?.focus();
  }

  private clearErrors(): void {
    this.fieldError.set(null);
    this.formError.set(null);
  }
}
