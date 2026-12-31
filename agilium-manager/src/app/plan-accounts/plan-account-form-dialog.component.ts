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
  PLAN_ACCOUNT_CODE_MAX_LENGTH,
  PLAN_ACCOUNT_NAME_MAX_LENGTH,
  PlanAccountItem,
  PlanAccountWriteRequest,
} from './plan-account.models';
import { PlanAccountService } from './plan-account.service';

interface PlanAccountFormState {
  parentId: string;
  code: string;
  name: string;
  type: string;
  status: string;
}

type PlanAccountFormField = keyof PlanAccountFormState;

const knownServerFields = new Set<string>(['name', 'parentId', 'code', 'type', 'status']);
const codePattern = /^\d+(\.\d+)*$/;

function emptyForm(): PlanAccountFormState {
  return { parentId: '', code: '', name: '', type: '', status: '1' };
}

@Component({
  selector: 'app-plan-account-form-dialog',
  templateUrl: './plan-account-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './plan-account-form-dialog.component.scss'],
})
export class PlanAccountFormDialogComponent implements OnInit {
  private readonly accounts = inject(PlanAccountService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly accountId = input<string | null>(null);
  readonly presetParentId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<PlanAccountFormState>(emptyForm());
  protected readonly parentOptions = signal<PlanAccountItem[]>([]);
  protected readonly loadedAccount = signal<PlanAccountItem | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected readonly nameMaxLength = PLAN_ACCOUNT_NAME_MAX_LENGTH;
  protected readonly codeMaxLength = PLAN_ACCOUNT_CODE_MAX_LENGTH;
  protected readonly isEdit = computed(() => this.accountId() !== null);
  protected readonly selectedParent = computed(() =>
    this.parentOptions().find((item) => item.id === this.form().parentId) ?? null,
  );
  protected readonly isChild = computed(() => this.form().parentId.trim().length > 0);
  protected readonly typeDisabled = computed(() => {
    if (!this.isEdit()) {
      return this.isChild();
    }

    const account = this.loadedAccount();
    return account !== null && (account.parentId !== null || account.hasChildren);
  });
  protected readonly codeDisabled = computed(() => this.isEdit());
  protected readonly parentLabel = computed(() => {
    const account = this.loadedAccount();
    if (!account) {
      return '';
    }

    if (!account.parentId) {
      return 'Conta raiz (sem pai)';
    }

    const parent = this.parentOptions().find((item) => item.id === account.parentId);
    return parent ? `${parent.code} ${parent.name}` : account.parentId;
  });

  ngOnInit(): void {
    this.loading.set(true);
    this.accounts.getTree(1).subscribe({
      next: (items) => {
        this.parentOptions.set(items);
        this.applyPresetParent();
        this.finishLoading();
      },
      error: () => {
        this.parentOptions.set([]);
        this.finishLoading();
      },
    });

    const id = this.accountId();
    if (id === null) {
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.accounts.getById(id).subscribe({
      next: (detail) => {
        this.loadedAccount.set(detail);
        this.form.set({
          parentId: detail.parentId ?? '',
          code: detail.code,
          name: detail.name,
          type: detail.type === 'debit' ? '1' : detail.type === 'credit' ? '2' : '',
          status: String(detail.status),
        });
        this.finishLoading();
      },
      error: (error: unknown) => {
        this.finishLoading();
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar o plano de contas.'
            : 'Não foi possível carregar a conta. Tente novamente.',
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

  protected updateField(field: PlanAccountFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      const value = target.value;
      this.form.update((current) => ({ ...current, [field]: value }));
      if (field === 'parentId' && !this.isEdit()) {
        this.applyParentType(value);
      }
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

    const id = this.accountId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ = id === null ? this.accounts.create(payload) : this.accounts.update(id, payload);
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

  private applyPresetParent(): void {
    if (this.isEdit()) {
      return;
    }

    const preset = this.presetParentId();
    if (!preset) {
      return;
    }

    const parent = this.parentOptions().find((item) => item.id === preset);
    if (parent) {
      this.form.update((current) => ({ ...current, parentId: parent.id }));
      this.applyParentType(parent.id);
    }
  }

  private applyParentType(parentId: string): void {
    const parent = this.parentOptions().find((item) => item.id === parentId);
    if (parent) {
      const type = parent.type === 'debit' ? '1' : parent.type === 'credit' ? '2' : '';
      this.form.update((current) => ({ ...current, type }));
    }
  }

  private finishLoading(): void {
    this.loading.set(false);
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  private buildRequest(): PlanAccountWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};
    const editing = this.isEdit();
    const hasParent = current.parentId.trim().length > 0;

    const name = current.name.trim();
    if (name.length === 0) {
      errors['name'] = 'Informe a descrição da conta.';
    } else if (name.length > PLAN_ACCOUNT_NAME_MAX_LENGTH) {
      errors['name'] =
        `A descrição deve ter no máximo ${PLAN_ACCOUNT_NAME_MAX_LENGTH} caracteres.`;
    }

    const code = current.code.trim();
    if (!editing) {
      if (!hasParent) {
        if (code.length === 0) {
          errors['code'] = 'Informe o código da conta.';
        } else if (code.length > PLAN_ACCOUNT_CODE_MAX_LENGTH) {
          errors['code'] =
            `O código deve ter no máximo ${PLAN_ACCOUNT_CODE_MAX_LENGTH} caracteres.`;
        } else if (!codePattern.test(code)) {
          errors['code'] = 'Use apenas números separados por ponto (ex.: 1.01).';
        }
      } else if (code.length > 0) {
        if (code.length > PLAN_ACCOUNT_CODE_MAX_LENGTH) {
          errors['code'] =
            `O código deve ter no máximo ${PLAN_ACCOUNT_CODE_MAX_LENGTH} caracteres.`;
        } else if (!codePattern.test(code)) {
          errors['code'] = 'Use apenas números separados por ponto (ex.: 1.01).';
        } else if (!code.startsWith(`${this.selectedParent()?.code ?? ''}.`)) {
          errors['code'] = 'O código deve iniciar com o código da conta pai.';
        }
      }

      if (!this.typeDisabled() && current.type !== '1' && current.type !== '2') {
        errors['type'] = 'Informe o tipo da conta.';
      }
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
      parentId: editing ? null : hasParent ? current.parentId : null,
      code: editing ? null : code.length > 0 ? code : null,
      name,
      type: this.typeDisabled() || current.type === '' ? null : Number(current.type),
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
              fieldErrors[key] = this.fieldMessage(key, body.errors[key]);
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            return;
          }
        }

        if (body?.error === 'PLAN_ACCOUNT_PARENT_NOT_FOUND') {
          this.fieldErrors.set({ parentId: 'Conta pai não encontrada nesta empresa.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (body?.error === 'PLAN_ACCOUNT_PARENT_INACTIVE') {
          this.fieldErrors.set({ parentId: 'A conta pai está inativa.' });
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
        this.formError.set('Sem permissão para salvar o plano de contas.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Conta não encontrada.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        if (code === 'PLAN_ACCOUNT_CODE_IN_USE') {
          this.fieldErrors.set({ code: 'Já existe uma conta com este código.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        this.formError.set('Não foi possível salvar: a conta possui filhas ou está em uso.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a conta. Tente novamente.');
  }

  private fieldMessage(field: string, messages: string[] | undefined): string {
    switch (field) {
      case 'name':
        return 'Descrição inválida.';
      case 'code':
        return 'Código inválido para a hierarquia da conta pai.';
      case 'parentId':
        return 'Conta pai inválida.';
      case 'type':
        return 'Tipo não pode ser diferente do tipo da conta pai.';
      case 'status':
        return 'Situação inválida.';
      default:
        return messages?.[0] ?? 'Valor inválido.';
    }
  }
}
