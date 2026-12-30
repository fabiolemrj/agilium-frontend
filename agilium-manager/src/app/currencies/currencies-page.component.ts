import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CurrencyFormDialogComponent } from './currency-form-dialog.component';
import {
  CurrencyItem,
  currencyChangeStatusLabel,
  currencyDocumentTypeLabel,
  currencyShortcutLabel,
  currencyStatusLabel,
  currencyTypeLabel,
} from './currency-directory.models';
import { CurrencyDirectoryService } from './currency-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_CURRENCY_TAG = 'TAG:2128';
const UPDATE_CURRENCY_TAG = 'TAG:2131';
const DELETE_CURRENCY_TAG = 'TAG:2129';

@Component({
  selector: 'app-currencies-page',
  imports: [RouterLink, CurrencyFormDialogComponent],
  templateUrl: './currencies-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './currencies-page.component.scss'],
})
export class CurrenciesPageComponent implements OnInit {
  private readonly directory = inject(CurrencyDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly currencies = signal<CurrencyItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ currencyId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_CURRENCY_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_CURRENCY_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_CURRENCY_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = currencyStatusLabel;
  protected readonly documentTypeLabel = currencyDocumentTypeLabel;
  protected readonly typeLabel = currencyTypeLabel;
  protected readonly changeStatusLabel = currencyChangeStatusLabel;
  protected readonly shortcutLabel = currencyShortcutLabel;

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

  protected formatRate(rate: number | null): string {
    if (rate === null || rate === undefined) {
      return '—';
    }

    return `${rate.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  }

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ currencyId: null });
  }

  protected openEdit(currency: CurrencyItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ currencyId: currency.currencyId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onCurrencySaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Moeda incluída com sucesso.' : 'Moeda atualizada com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteCurrency(currency: CurrencyItem): void {
    if (!window.confirm(`Deseja excluir a moeda ${currency.code} — ${currency.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(currency.currencyId);
    this.directory.delete(currency.currencyId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Moeda excluída com sucesso.');
        const targetPage =
          this.currencies().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir moedas.';
      }

      if (error.status === 404) {
        return 'Moeda não encontrada.';
      }

      if (error.status === 409 && code === 'CURRENCY_IN_USE') {
        return 'Não é possível excluir: a moeda está vinculada a caixas, vendas ou pedidos.';
      }
    }

    return 'Não foi possível excluir a moeda. Tente novamente.';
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
          this.currencies.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.currencies.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
