import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { InventoryCountFormDialogComponent } from './inventory-count-form-dialog.component';
import { InventoryCountItemsDialogComponent } from './inventory-count-items-dialog.component';
import {
  INVENTORY_COUNT_CANCEL_TAG,
  INVENTORY_COUNT_CREATE_TAG,
  INVENTORY_COUNT_FINISH_TAG,
  INVENTORY_COUNT_START_TAG,
  INVENTORY_COUNT_STATUS_IN_PROGRESS,
  INVENTORY_COUNT_STATUS_OPEN,
  INVENTORY_COUNT_UPDATE_TAG,
  InventoryCountListItem,
  inventoryCountAnalysisTypeLabel,
  inventoryCountStatusLabel,
} from './inventory-count.models';
import { InventoryCountService } from './inventory-count.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1' | '2' | '3';
type CountAction = 'start' | 'finish' | 'cancel';

@Component({
  selector: 'app-inventory-counts-page',
  imports: [RouterLink, InventoryCountFormDialogComponent, InventoryCountItemsDialogComponent],
  templateUrl: './inventory-counts-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './inventory-counts-page.component.scss'],
})
export class InventoryCountsPageComponent implements OnInit {
  private readonly service = inject(InventoryCountService);
  private readonly auth = inject(AuthService);

  protected readonly counts = signal<InventoryCountListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ countId: string | null } | null>(null);
  protected readonly itemsTarget = signal<{
    countId: string;
    label: string;
    status: number;
    analysisType: number;
  } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.hasTag(INVENTORY_COUNT_CREATE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(INVENTORY_COUNT_UPDATE_TAG));
  protected readonly canCancel = computed(() => this.hasTag(INVENTORY_COUNT_CANCEL_TAG));
  protected readonly canStart = computed(() => this.hasTag(INVENTORY_COUNT_START_TAG));
  protected readonly canFinish = computed(() => this.hasTag(INVENTORY_COUNT_FINISH_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canCancel() || this.canStart() || this.canFinish(),
  );

  protected readonly statusLabel = inventoryCountStatusLabel;
  protected readonly analysisTypeLabel = inventoryCountAnalysisTypeLabel;
  protected readonly openStatus = INVENTORY_COUNT_STATUS_OPEN;
  protected readonly inProgressStatus = INVENTORY_COUNT_STATUS_IN_PROGRESS;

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
    this.formTarget.set({ countId: null });
  }

  protected openEdit(count: InventoryCountListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ countId: count.id });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onCountSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Inventário incluído com sucesso.' : 'Inventário atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected openItems(count: InventoryCountListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.itemsTarget.set({
      countId: count.id,
      label: `${count.code} - ${count.description}`,
      status: count.status,
      analysisType: count.analysisType,
    });
  }

  protected closeItems(): void {
    this.itemsTarget.set(null);
  }

  protected onItemsChanged(): void {
    this.loadPage(this.page());
  }

  protected startCount(count: InventoryCountListItem): void {
    if (!window.confirm(`Confirma o início do inventário ${count.code}?`)) {
      return;
    }

    this.runAction(count, 'start');
  }

  protected finishCount(count: InventoryCountListItem): void {
    if (!window.confirm('Confirma a conclusão do inventário selecionado?')) {
      return;
    }

    this.runAction(count, 'finish');
  }

  protected cancelCount(count: InventoryCountListItem): void {
    if (!window.confirm('Confirma o cancelamento do inventário selecionado?')) {
      return;
    }

    this.runAction(count, 'cancel');
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR');
  }

  private runAction(count: InventoryCountListItem, action: CountAction): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.busyId.set(count.id);
    const request$ =
      action === 'start'
        ? this.service.start(count.id)
        : action === 'finish'
          ? this.service.finish(count.id)
          : this.service.cancel(count.id);
    request$.subscribe({
      next: () => {
        this.busyId.set(null);
        this.actionMessage.set(
          action === 'start'
            ? 'Inventário iniciado com sucesso.'
            : action === 'finish'
              ? 'Inventário concluído com sucesso.'
              : 'Inventário cancelado com sucesso.',
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.actionErrorMessage(error));
      },
    });
  }

  private actionErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para esta operação.';
      }

      if (error.status === 404) {
        return 'Inventário não encontrado.';
      }

      if (error.status === 409) {
        switch (code) {
          case 'INVENTORY_COUNT_NOT_OPEN':
            return 'Somente inventários abertos podem ser iniciados.';
          case 'INVENTORY_COUNT_NOT_IN_PROGRESS':
            return 'Somente inventários em execução podem ser concluídos.';
          case 'INVENTORY_COUNT_NOT_EDITABLE':
            return 'O inventário não permite esta operação na situação atual.';
          case 'INVENTORY_COUNT_PENDING_ITEMS':
            return 'Inventário não pode ser concluído, pois ainda existem itens que não foram inventariados!';
          case 'INVENTORY_COUNT_BLOCKED_PRODUCT':
            return 'Não é possível lançar perda/sobra de produtos COMBO ou COMPOSTO.';
          default:
            return 'Não foi possível concluir a operação: registro em uso ou conflitante.';
        }
      }
    }

    return 'Não foi possível concluir a operação. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.service
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
      })
      .subscribe({
        next: (result) => {
          this.counts.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
