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
import { AuthService } from '../auth.service';
import {
  PRODUCT_SUBGROUP_NAME_MAX_LENGTH,
  ProductGroupWriteRequest,
  ProductSubGroupItem,
  productGroupStatusLabel,
} from './product-group-directory.models';
import { ProductGroupDirectoryService } from './product-group-directory.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

const UPDATE_GROUP_TAG = 'TAG:2015';

@Component({
  selector: 'app-product-subgroups-dialog',
  templateUrl: './product-subgroups-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './product-subgroups-dialog.component.scss'],
})
export class ProductSubGroupsDialogComponent implements OnInit {
  private readonly directory = inject(ProductGroupDirectoryService);
  private readonly auth = inject(AuthService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly groupId = input.required<string>();
  readonly groupLabel = input<string>('');
  readonly cancelled = output<void>();
  readonly changed = output<void>();

  protected readonly state = signal<DialogState>('loading');
  protected readonly items = signal<ProductSubGroupItem[]>([]);
  protected readonly editingId = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly status = signal('1');
  protected readonly saving = signal(false);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);

  protected readonly canManage = computed(
    () => this.auth.currentUser()?.permissions?.includes(UPDATE_GROUP_TAG) ?? false,
  );
  protected readonly statusLabel = productGroupStatusLabel;
  protected readonly nameMaxLength = PRODUCT_SUBGROUP_NAME_MAX_LENGTH;

  ngOnInit(): void {
    this.load(true);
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

  protected startCreate(): void {
    this.editingId.set(null);
    this.name.set('');
    this.status.set('1');
    this.formError.set(null);
    this.actionError.set(null);
    this.actionMessage.set(null);
  }

  protected startEdit(item: ProductSubGroupItem): void {
    this.editingId.set(item.subGroupId);
    this.name.set(item.name);
    this.status.set(String(item.status));
    this.formError.set(null);
    this.actionError.set(null);
    this.actionMessage.set(null);
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.name.set('');
    this.status.set('1');
    this.formError.set(null);
  }

  protected updateName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.name.set(event.target.value);
      this.formError.set(null);
    }
  }

  protected updateStatus(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.status.set(event.target.value);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const name = this.name().trim();
    if (name.length === 0) {
      this.formError.set('Informe o nome do subgrupo.');
      return;
    }

    if (name.length > PRODUCT_SUBGROUP_NAME_MAX_LENGTH) {
      this.formError.set(
        `O nome do subgrupo deve ter no máximo ${PRODUCT_SUBGROUP_NAME_MAX_LENGTH} caracteres.`,
      );
      return;
    }

    const request: ProductGroupWriteRequest = { name, status: Number(this.status()) };
    const editingId = this.editingId();
    this.saving.set(true);
    this.formError.set(null);
    this.actionError.set(null);
    this.actionMessage.set(null);
    const request$ =
      editingId === null
        ? this.directory.createSubGroup(this.groupId(), request)
        : this.directory.updateSubGroup(this.groupId(), editingId, request);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.actionMessage.set(
          editingId === null ? 'Subgrupo incluído com sucesso.' : 'Subgrupo atualizado com sucesso.',
        );
        this.editingId.set(null);
        this.name.set('');
        this.status.set('1');
        this.load(false);
        this.changed.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.writeErrorMessage(error));
      },
    });
  }

  protected deleteItem(item: ProductSubGroupItem): void {
    if (!window.confirm(`Deseja excluir o subgrupo ${item.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(item.subGroupId);
    this.directory.deleteSubGroup(this.groupId(), item.subGroupId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Subgrupo excluído com sucesso.');
        if (this.editingId() === item.subGroupId) {
          this.cancelEdit();
        }

        this.load(false);
        this.changed.emit();
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  protected retry(): void {
    this.load(true);
  }

  private load(showLoading: boolean): void {
    if (showLoading) {
      this.state.set('loading');
    }

    this.directory.getSubGroups(this.groupId()).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.state.set(rows.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.items.set([]);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private writeErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 400) {
        return 'Verifique os dados informados.';
      }

      if (error.status === 403) {
        return 'Sem permissão para salvar subgrupos.';
      }

      if (error.status === 404 && code === 'PRODUCT_GROUP_NOT_FOUND') {
        return 'Grupo não encontrado para esta empresa.';
      }

      if (error.status === 404) {
        return 'Subgrupo não encontrado.';
      }

      if (error.status === 409) {
        return 'Não foi possível salvar o subgrupo: registro em uso ou duplicado.';
      }
    }

    return 'Não foi possível salvar o subgrupo. Tente novamente.';
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir subgrupos.';
      }

      if (error.status === 404) {
        return 'Subgrupo não encontrado.';
      }

      if (error.status === 409 && code === 'PRODUCT_SUBGROUP_IN_USE') {
        return 'Não é possível excluir: o subgrupo está associado a produtos.';
      }
    }

    return 'Não foi possível excluir o subgrupo. Tente novamente.';
  }
}
