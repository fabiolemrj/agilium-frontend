import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { SaleCancelDialogComponent } from './sale-cancel-dialog.component';
import { SaleDetailDialogComponent } from './sale-detail-dialog.component';
import {
  SALE_CANCEL_TAG,
  SALE_DOCUMENT_TYPES,
  SALE_EMISSION_STATUSES,
  SALE_REGISTER_OPEN,
  SALE_STATUS_ACTIVE,
  SaleListItem,
  saleDocumentTypeLabel,
  saleEmissionLabel,
  saleRegisterStatusLabel,
  saleStatusLabel,
} from './sale.models';
import { SaleService } from './sale.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const SUMMARY_EMPTY_MESSAGE = 'Nenhuma venda encontrada para esta consulta.';

@Component({
  selector: 'app-sales-page',
  imports: [RouterLink, SaleDetailDialogComponent, SaleCancelDialogComponent],
  templateUrl: './sales-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './sales-page.component.scss'],
})
export class SalesPageComponent implements OnInit {
  private readonly service = inject(SaleService);
  private readonly auth = inject(AuthService);

  protected readonly sales = signal<SaleListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly emissionFilter = signal<'all' | '0' | '1' | '2' | '3'>('all');
  protected readonly documentTypeFilter = signal<'all' | '1' | '2'>('all');
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly detailTarget = signal<{ saleId: string; label: string } | null>(null);
  protected readonly cancelTarget = signal<{ saleId: string; label: string } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);

  protected readonly canCancel = computed(() => this.hasTag(SALE_CANCEL_TAG));
  protected readonly emptyMessage = SUMMARY_EMPTY_MESSAGE;

  protected readonly statusLabel = saleStatusLabel;
  protected readonly emissionLabel = saleEmissionLabel;
  protected readonly documentTypeLabel = saleDocumentTypeLabel;
  protected readonly registerStatusLabel = saleRegisterStatusLabel;
  protected readonly activeStatus = SALE_STATUS_ACTIVE;
  protected readonly registerOpen = SALE_REGISTER_OPEN;
  protected readonly emissions = SALE_EMISSION_STATUSES;
  protected readonly documentTypes = SALE_DOCUMENT_TYPES;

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

  protected updateEmissionFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.emissionFilter.set(select.value as 'all' | '0' | '1' | '2' | '3');
      this.loadPage(1);
    }
  }

  protected updateDocumentTypeFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.documentTypeFilter.set(select.value as 'all' | '1' | '2');
      this.loadPage(1);
    }
  }

  protected updateFromDate(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.fromDate.set(input.value);
    }
  }

  protected updateToDate(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.toDate.set(input.value);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    if (this.fromDate() && this.toDate() && this.fromDate() > this.toDate()) {
      this.actionError.set('A data final deve ser igual ou posterior à data inicial.');
      return;
    }

    this.actionError.set(null);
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

  protected openDetail(sale: SaleListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.detailTarget.set({ saleId: sale.id, label: this.saleLabel(sale) });
  }

  protected closeDetail(): void {
    this.detailTarget.set(null);
  }

  protected openCancel(sale: SaleListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.cancelTarget.set({ saleId: sale.id, label: this.saleLabel(sale) });
  }

  protected closeCancel(): void {
    this.cancelTarget.set(null);
  }

  protected onSaleCancelled(): void {
    this.cancelTarget.set(null);
    this.actionMessage.set('Venda cancelada com sucesso.');
    this.loadPage(this.page());
  }

  protected canCancelSale(sale: SaleListItem): boolean {
    return this.canCancel()
      && sale.status === SALE_STATUS_ACTIVE
      && sale.registerStatus === SALE_REGISTER_OPEN;
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected fiscalDocumentLabel(sale: SaleListItem): string {
    if (sale.emissionStatus === 0) {
      return '—';
    }

    const type = saleDocumentTypeLabel(sale.fiscalDocumentType);
    const number = sale.fiscalNumber !== null ? ` Nº ${sale.fiscalNumber}` : '';
    const series = sale.fiscalSeries ? ` / ${sale.fiscalSeries}` : '';
    return `${type}${number}${series}`;
  }

  private saleLabel(sale: SaleListItem): string {
    const date = sale.soldAt ? this.formatDateTime(sale.soldAt) : '—';
    return `Venda nº ${sale.number} · ${date}`;
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    const emission = this.emissionFilter();
    const documentType = this.documentTypeFilter();
    this.service
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
        emission: emission === 'all' ? undefined : Number(emission),
        documentType: documentType === 'all' ? undefined : Number(documentType),
        from: this.fromDate() || undefined,
        to: this.toDate() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.sales.set(result.items);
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
