import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { ProfileSummary } from '../profiles/profile-directory.models';
import { UserDirectoryEntry, UserUpdateRequest } from './user-directory.models';
import { UserDirectoryService } from './user-directory.service';

type UserFormField = 'displayName' | 'userName' | 'email' | 'profileId';

const FIELD_ORDER: readonly UserFormField[] = ['displayName', 'userName', 'email', 'profileId'];

const FIELD_ELEMENT_IDS: Record<UserFormField, string> = {
  displayName: 'user-form-display-name',
  userName: 'user-form-user-name',
  email: 'user-form-email',
  profileId: 'user-form-profile',
};

@Component({
  selector: 'app-user-edit-dialog',
  templateUrl: './user-edit-dialog.component.html',
  styleUrl: './user-edit-dialog.component.scss',
})
export class UserEditDialogComponent implements OnInit {
  private readonly directory = inject(UserDirectoryService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly entry = input.required<UserDirectoryEntry>();
  readonly profiles = input<readonly ProfileSummary[]>([]);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  protected readonly displayName = signal('');
  protected readonly userName = signal('');
  protected readonly email = signal('');
  protected readonly profileId = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<UserFormField, string>>>({});

  private readonly fields: Record<UserFormField, WritableSignal<string>> = {
    displayName: this.displayName,
    userName: this.userName,
    email: this.email,
    profileId: this.profileId,
  };

  protected readonly profileOptions = computed<readonly ProfileSummary[]>(() => {
    const options = [...this.profiles()];
    const entry = this.entry();
    const profileId = entry.profileId ?? '';
    if (profileId.length > 0 && !options.some((profile) => profile.profileId === profileId)) {
      options.push({ profileId, description: entry.profileName ?? '', userCount: 0 });
    }
    return options;
  });

  constructor() {
    effect(() => {
      const dialog = this.dialog();
      if (dialog) {
        dialog.nativeElement.focus();
      }
    });
  }

  ngOnInit(): void {
    const entry = this.entry();
    this.displayName.set(entry.displayName);
    this.userName.set(entry.userName);
    this.email.set(entry.email ?? '');
    this.profileId.set(entry.profileId ?? '');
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

  protected updateField(field: UserFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.fields[field].set(target.value);
    }
    this.clearFieldError(field);
  }

  protected fieldError(field: UserFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const errors = this.validate();
    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      this.focusFirstInvalid(errors);
      return;
    }

    const request: UserUpdateRequest = {
      displayName: this.displayName().trim(),
      userName: this.userName().trim(),
      email: this.email().trim() || null,
      profileId: this.profileId(),
    };

    this.saving.set(true);
    this.formError.set(null);
    this.fieldErrors.set({});
    this.directory.update(this.entry().userId, request).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applyServerError(error);
      },
    });
  }

  private validate(): Partial<Record<UserFormField, string>> {
    const errors: Partial<Record<UserFormField, string>> = {};

    const displayName = this.displayName().trim();
    if (displayName.length === 0) {
      errors.displayName = 'Informe o nome.';
    } else if (displayName.length > 50) {
      errors.displayName = 'O nome deve ter no máximo 50 caracteres.';
    }

    const userName = this.userName().trim();
    if (userName.length === 0) {
      errors.userName = 'Informe o usuário.';
    } else if (userName.length > 20) {
      errors.userName = 'O usuário deve ter no máximo 20 caracteres.';
    } else if (/\s/.test(userName)) {
      errors.userName = 'O usuário não pode conter espaços.';
    }

    const email = this.email().trim();
    if (email.length > 0) {
      if (email.length > 100) {
        errors.email = 'O e-mail deve ter no máximo 100 caracteres.';
      } else if (!email.includes('@') || email.startsWith('@') || email.endsWith('@')) {
        errors.email = 'E-mail inválido.';
      }
    }

    if (!/^[1-9]\d*$/.test(this.profileId())) {
      errors.profileId = 'Selecione o perfil.';
    }

    return errors;
  }

  private clearFieldError(field: UserFormField): void {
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

  private focusFirstInvalid(errors: Partial<Record<UserFormField, string>>): void {
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (!first) {
      return;
    }

    this.host.nativeElement.querySelector<HTMLElement>(`#${FIELD_ELEMENT_IDS[first]}`)?.focus();
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        if (code === 'USER_NAME_ALREADY_EXISTS') {
          this.applyFieldError('userName', 'Já existe um usuário com este nome de usuário.');
          return;
        }

        this.formError.set('Não foi possível salvar o usuário. Tente novamente.');
        return;
      }

      if (error.status === 400) {
        const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
        if (body?.errors) {
          const fieldErrors: Partial<Record<UserFormField, string>> = {};
          for (const key of Object.keys(body.errors)) {
            if (key in FIELD_ELEMENT_IDS) {
              const field = key as UserFormField;
              fieldErrors[field] = this.serverFieldMessage(field);
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            this.focusFirstInvalid(fieldErrors);
            return;
          }
        }

        if (body?.error === 'USER_REFERENCE_MISSING') {
          this.formError.set('Perfil não encontrado no cadastro.');
          return;
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para editar usuários.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Usuário não encontrado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o usuário. Tente novamente.');
  }

  private applyFieldError(field: UserFormField, message: string): void {
    this.fieldErrors.set({ [field]: message });
    this.formError.set('Corrija os campos destacados.');
    this.focusFirstInvalid({ [field]: message });
  }

  private serverFieldMessage(field: UserFormField): string {
    switch (field) {
      case 'displayName':
        return 'Nome inválido.';
      case 'userName':
        return 'Usuário inválido.';
      case 'email':
        return 'E-mail inválido.';
      case 'profileId':
        return 'Perfil inválido.';
    }
  }
}
