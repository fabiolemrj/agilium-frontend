import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { LossFormDialogComponent } from './loss-form-dialog.component';
import {
  LOSS_CREATE_TAG,
  LOSS_DELETE_TAG,
  LOSS_REASONS,
  LOSS_UPDATE_TAG,
  LossListItem,
  lossMovementLabel,
  lossReasonLabel,
} from './loss.models';
import { LossService } from './loss.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type MovementFilter = 'all' | '1' | '2';
type ReasonFilter = 'all' | '1' | '2' | '3' | '4' | '5' | '6';

@Component({
  selector: 'app-losses-page',
  imports: [RouterLink, LossFormDialogComponent],
  templateUrl: './losses-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './losses-page.component.scss'],
})
export class LossesPageComponent implements OnInit {
  private readonly service = inject(LossService);
  private readonly auth = inject(AuthService);

  protected readonly losses = signal<LossListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly movementFilter = signal<MovementFilter>('all');
  protected readonly reasonFilter = signal<ReasonFilter>('all');
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ lossId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.hasTag(LOSS_CREATE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(LOSS_UPDATE_TAG));
  protected readonly canDelete = computed(() => this.hasTag(LOSS_DELETE_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly reasons = LOSS_REASONS;
  protected readonly movementLabel = lossMovementLabel;
  protected readonly reasonLabel = lossReasonLabel;

  ngOnInit(): void {
    this.loadPage(1);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected updateMovementFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.movementFilter.set(select.value as MovementFilter);
      this.loadPage(1);
    }
  }

  protected updateReasonFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.reasonFilter.set(select.value as ReasonFilter);
      this.loadPage(1);
    }
  }

  protected updateDateFrom(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateFrom.set(input.value);
      this.applyDateFilter();
    }
  }

  protected updateDateTo(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateTo.set(input.value);
      this.applyDateFilter();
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
    this.formTarget.set({ lossId: null });
  }

  protected openEdit(loss: LossListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ lossId: loss.lossId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onLossSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Lançamento incluído com sucesso.' : 'Lançamento atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteLoss(loss: LossListItem): void {
    const question = `Deseja excluir o lançamento ${loss.code} (${lossMovementLabel(
      loss.movement,
    )}) de ${loss.productName ?? 'produto'}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(loss.lossId);
    this.service.delete(loss.lossId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Lançamento excluído com sucesso.');
        const targetPage =
          this.losses().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }

    const pad = (part: number) => String(part).padStart(2, '0');
    return (
      `${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()} ` +
      `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`
    );
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  }

  private applyDateFilter(): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (!(from.length > 0 && to.length > 0 && from > to)) {
      this.actionError.set(null);
    }

    this.loadPage(1);
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para excluir lançamentos.';
      }

      if (error.status === 404) {
        return 'Lançamento não encontrado.';
      }
    }

    return 'Não foi possível excluir o lançamento. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (from.length > 0 && to.length > 0 && from > to) {
      this.actionError.set('A data final deve ser maior ou igual à data inicial.');
      return;
    }

    this.state.set('loading');
    const movement = this.movementFilter();
    const reason = this.reasonFilter();
    this.service
      .getPage(this.searchText(), page, this.pageSize, {
        movement: movement === 'all' ? undefined : Number(movement),
        reason: reason === 'all' ? undefined : Number(reason),
        dateFrom: this.dateFrom().trim() || undefined,
        dateTo: this.dateTo().trim() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.losses.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.losses.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
