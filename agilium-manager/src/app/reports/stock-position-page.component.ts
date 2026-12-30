import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  STOCK_POSITION_PAGE_SIZE,
  STOCK_POSITION_REPORT_TAG,
  StockPositionFilters,
  StockPositionGroupOption,
  StockPositionResult,
  StockPositionStockOption,
  stockTypeLabel,
} from './stock-position.models';
import { StockPositionService } from './stock-position.service';

type ReportState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-stock-position-page',
  imports: [RouterLink],
  templateUrl: './stock-position-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './stock-position-page.component.scss'],
})
export class StockPositionPageComponent implements OnInit {
  private readonly service = inject(StockPositionService);
  private readonly auth = inject(AuthService);

  protected readonly stocks = signal<StockPositionStockOption[]>([]);
  protected readonly groups = signal<StockPositionGroupOption[]>([]);
  protected readonly stockId = signal('');
  protected readonly groupId = signal('');
  protected readonly onlyBelowMinimum = signal(false);

  protected readonly state = signal<ReportState>('loading');
  protected readonly result = signal<StockPositionResult | null>(null);
  protected readonly page = signal(1);
  protected readonly pageSize = STOCK_POSITION_PAGE_SIZE;
  protected readonly filterError = signal<string | null>(null);
  protected readonly printError = signal<string | null>(null);
  protected readonly emittedAt = signal(new Date());

  protected readonly pageCount = computed(() => {
    const total = this.result()?.totalCount ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  });

  protected readonly stockTypeLabel = stockTypeLabel;

  ngOnInit(): void {
    if (!this.hasTag(STOCK_POSITION_REPORT_TAG)) {
      this.state.set('forbidden');
      return;
    }

    this.service.getLookups().subscribe({
      next: (lookups) => {
        this.stocks.set(lookups.stocks);
        this.groups.set(lookups.groups);
        const defaultStock = lookups.stocks[0]?.stockId ?? '';
        this.stockId.set(defaultStock);
        if (defaultStock.length === 0) {
          this.state.set('empty');
          this.filterError.set('É obrigatório selecionar um estoque.');
          return;
        }

        this.loadReport(1);
      },
      error: (error: unknown) => {
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  protected updateStock(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.stockId.set(select.value);
    }
  }

  protected updateGroup(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.groupId.set(select.value);
    }
  }

  protected updateOnlyBelowMinimum(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.onlyBelowMinimum.set(input.checked);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.loadReport(1);
  }

  protected previousPage(): void {
    if (this.page() > 1) {
      this.loadReport(this.page() - 1);
    }
  }

  protected nextPage(): void {
    if (this.page() < this.pageCount()) {
      this.loadReport(this.page() + 1);
    }
  }

  protected retry(): void {
    if (this.stockId().length === 0) {
      this.service.getLookups().subscribe({
        next: (lookups) => {
          this.stocks.set(lookups.stocks);
          this.groups.set(lookups.groups);
          const defaultStock = lookups.stocks[0]?.stockId ?? '';
          this.stockId.set(defaultStock);
          if (defaultStock.length > 0) {
            this.loadReport(1);
          }
        },
        error: () => this.state.set('error'),
      });
      return;
    }

    this.loadReport(this.page());
  }

  protected formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  }

  protected formatEmittedAt(): string {
    const now = this.emittedAt();
    return `${this.pad(now.getDate())}/${this.pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  }

  protected printReport(): void {
    const result = this.result();
    if (result === null) {
      return;
    }

    this.printError.set(null);
    const printWindow = window.open('', '_blank', 'width=1100,height=800');
    if (printWindow === null) {
      this.printError.set(
        'Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups.',
      );
      return;
    }

    printWindow.document.open();
    printWindow.document.write(this.buildPrintHtml(result));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  private loadReport(page: number): void {
    const filters = this.buildFilters();
    if (filters === null) {
      return;
    }

    this.filterError.set(null);
    this.printError.set(null);
    this.state.set('loading');
    this.service.getReport(filters, page, this.pageSize).subscribe({
      next: (result) => {
        this.result.set(result);
        this.page.set(result.page);
        this.emittedAt.set(new Date());
        this.state.set(result.items.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.result.set(null);
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        if (status === 403) {
          this.state.set('forbidden');
          return;
        }

        if (status === 404) {
          this.filterError.set('Estoque não encontrado nesta empresa.');
          this.state.set('error');
          return;
        }

        this.state.set('error');
      },
    });
  }

  private buildFilters(): StockPositionFilters | null {
    const stockId = this.stockId().trim();
    if (stockId.length === 0) {
      this.filterError.set('É obrigatório selecionar um estoque.');
      return null;
    }

    return {
      stockId,
      groupId: this.groupId() || undefined,
      onlyBelowMinimum: this.onlyBelowMinimum(),
    };
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private pad(part: number): string {
    return String(part).padStart(2, '0');
  }

  private buildPrintHtml(result: StockPositionResult): string {
    const header =
      `<div class="company">${escapeHtml(result.companyName ?? '')}</div>` +
      `<div class="meta"><span>Data: ${escapeHtml(this.formatEmittedAt())}</span>` +
      `<span>Página: ${result.page} de ${this.pageCount()}</span></div>` +
      '<h1>Relatório de Posição de Estoque</h1>' +
      `<div class="meta"><span>Estoque: ${escapeHtml(result.stockDescription)}</span>` +
      `<span>Tipo: ${escapeHtml(this.stockTypeLabel(result.stockType))}</span></div>`;

    const rows = result.items
      .map(
        (item) =>
          '<tr>' +
          `<td>${escapeHtml(item.productCode)}</td>` +
          `<td>${escapeHtml(item.productName)}</td>` +
          `<td>${escapeHtml(item.groupName ?? '')}</td>` +
          `<td class="num">${escapeHtml(this.formatQuantity(item.quantity))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(item.averageCost))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(item.financialValue))}</td>` +
          `<td class="num">${escapeHtml(this.formatQuantity(item.minimumQuantity))}</td>` +
          `<td${item.belowMinimum ? ' class="below"' : ''}>${escapeHtml(item.situation)}</td>` +
          '</tr>',
      )
      .join('');

    const table =
      '<table><thead><tr>' +
      '<th>Código</th><th>Produto</th><th>Grupo Produto</th><th>Total Estoque</th>' +
      '<th>Custo Médio</th><th>Valor Financ.</th><th>Quant. Mínima</th><th>Situação</th>' +
      `</tr></thead><tbody>${rows}</tbody></table>`;

    const summary =
      '<div class="summary">' +
      `<span>Quantidade de Produtos: ${result.summary.productCount}</span>` +
      `<span>Total em Estoque: ${escapeHtml(this.formatQuantity(result.summary.totalQuantity))}</span>` +
      `<span>Valor Financeiro: ${escapeHtml(this.formatMoney(result.summary.totalFinancialValue))}</span>` +
      '</div>';

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório de Posição de Estoque</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; margin: 18px; color: #111; }
  .company { font-size: 13px; font-weight: bold; text-align: center; }
  h1 { font-size: 16px; text-align: center; margin: 6px 0; }
  .meta { display: flex; justify-content: space-between; gap: 16px; margin: 2px 0; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #ccc; padding: 3px 5px; text-align: left; font-size: 11px; }
  th { background: #eee; }
  .num { text-align: right; }
  .below { color: #b3261e; font-weight: bold; }
  .summary { display: flex; gap: 18px; margin-top: 10px; font-size: 11px; font-weight: bold; }
</style>
</head>
<body>
  ${header}
  ${table}
  ${summary}
</body>
</html>`;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
