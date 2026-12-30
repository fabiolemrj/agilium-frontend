import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { InventoryFormDialogComponent } from './inventory-form-dialog.component';
import {
  InventoryListItem,
  inventoryStatusLabel,
  inventoryTypeLabel,
} from './inventory-directory.models';
import { InventoryDirectoryService } from './inventory-directory.service';
import { InventoryRecordsDialogComponent } from './inventory-records-dialog.component';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';
type TypeFilter = 'all' | '1' | '2';

const CREATE_STOCK_TAG = 'TAG:2051';
const UPDATE_STOCK_TAG = 'TAG:2054';
const DELETE_STOCK_TAG = 'TAG:2052';

@Component({
  selector: 'app-inventory-page',
  imports: [RouterLink, InventoryFormDialogComponent, InventoryRecordsDialogComponent],
  templateUrl: './inventory-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './inventory-page.component.scss'],
})
export class InventoryPageComponent implements OnInit {
  private readonly directory = inject(InventoryDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly stocks = signal<InventoryListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ stockId: string | null } | null>(null);
  protected readonly recordsTarget = signal<{ stockId: string; label: string } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_STOCK_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_STOCK_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_STOCK_TAG));

  protected readonly typeLabel = inventoryTypeLabel;
  protected readonly statusLabel = inventoryStatusLabel;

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

  protected updateTypeFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.typeFilter.set(select.value as TypeFilter);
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
    this.formTarget.set({ stockId: null });
  }

  protected openEdit(stock: InventoryListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ stockId: stock.stockId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected openRecords(stock: InventoryListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.recordsTarget.set({ stockId: stock.stockId, label: stock.description });
  }

  protected closeRecords(): void {
    this.recordsTarget.set(null);
  }

  protected onStockSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Estoque incluído com sucesso.' : 'Estoque atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteStock(stock: InventoryListItem): void {
    if (!window.confirm(`Deseja excluir o estoque ${stock.description}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(stock.stockId);
    this.directory.delete(stock.stockId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Estoque excluído com sucesso.');
        const targetPage =
          this.stocks().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir estoques.';
      }

      if (error.status === 404) {
        return 'Estoque não encontrado.';
      }

      if (error.status === 409 && code === 'INVENTORY_IN_USE') {
        return 'Não é possível excluir: o estoque possui produtos, movimentações ou composição vinculados.';
      }
    }

    return 'Não foi possível excluir o estoque. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    const type = this.typeFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
        type: type === 'all' ? undefined : Number(type),
      })
      .subscribe({
        next: (result) => {
          this.stocks.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.stocks.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
