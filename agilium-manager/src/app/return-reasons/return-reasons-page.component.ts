import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ReturnReasonFormDialogComponent } from './return-reason-form-dialog.component';
import { ReturnReasonItem, returnReasonStatusLabel } from './return-reason.models';
import { ReturnReasonService } from './return-reason.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_REASON_TAG = 'TAG:2151';
const UPDATE_REASON_TAG = 'TAG:2154';
const DELETE_REASON_TAG = 'TAG:2152';

@Component({
  selector: 'app-return-reasons-page',
  imports: [RouterLink, ReturnReasonFormDialogComponent],
  templateUrl: './return-reasons-page.component.html',
  styleUrl: '../shared/directory-page.scss',
})
export class ReturnReasonsPageComponent implements OnInit {
  private readonly directory = inject(ReturnReasonService);
  private readonly auth = inject(AuthService);

  protected readonly reasons = signal<ReturnReasonItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ reasonId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_REASON_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_REASON_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_REASON_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = returnReasonStatusLabel;

  ngOnInit(): void {
    this.loadPage(1);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected updateStatusFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.statusFilter.set(select.value as StatusFilter);
      this.loadPage(1);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.loadPage(1);
  }

  protected previousPage(): void {
    if (this.page() > 1) {
      this.loadPage(this.page() - 1);
    }
  }

  protected nextPage(): void {
    if (this.page() < this.pageCount()) {
      this.loadPage(this.page() + 1);
    }
  }

  protected retry(): void {
    this.loadPage(this.page());
  }

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ reasonId: null });
  }

  protected openEdit(reason: ReturnReasonItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ reasonId: reason.id });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onReasonSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Motivo incluído com sucesso.' : 'Motivo atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteReason(reason: ReturnReasonItem): void {
    if (!window.confirm(`Deseja excluir o motivo ${reason.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(reason.id);
    this.directory.delete(reason.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Motivo excluído com sucesso.');
        const targetPage =
          this.reasons().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir motivos de devolução.';
      }

      if (error.status === 404) {
        return 'Motivo não encontrado.';
      }

      if (error.status === 409 && code === 'RETURN_REASON_IN_USE') {
        return 'Não é possível excluir: o motivo está vinculado a devoluções.';
      }
    }

    return 'Não foi possível excluir o motivo. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, status === 'all' ? undefined : Number(status))
      .subscribe({
        next: (result) => {
          this.reasons.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.reasons.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
