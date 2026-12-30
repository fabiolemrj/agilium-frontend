import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  SALES_REPORT_DETAILED_TAG,
  SALES_REPORT_PAGE_SIZE,
  SALES_REPORT_SIMPLIFIED_TAG,
  SALES_REPORT_STATUS_ACTIVE,
  SALES_REPORT_STATUS_CANCELLED,
  SalesReportEmployeeOption,
  SalesReportFilters,
  SalesReportResult,
  SalesReportSale,
  salesReportItemStatusLabel,
  salesReportPeriodDefaults,
  salesReportStatusLabel,
} from './sales-report.models';
import { SalesReportService } from './sales-report.service';

type ReportState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-sales-report-page',
  imports: [RouterLink],
  templateUrl: './sales-report-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './sales-report-page.component.scss'],
})
export class SalesReportPageComponent implements OnInit {
  private readonly service = inject(SalesReportService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly detailed = signal(false);
  protected readonly reportTitle = computed(() =>
    this.detailed() ? 'Lista de Vendas Detalhada' : 'Lista de Vendas Simplificada',
  );
  protected readonly reportTypeLabel = computed(() =>
    this.detailed() ? 'Detalhado' : 'Simplificado',
  );
  protected readonly requiredTag = computed(() =>
    this.detailed() ? SALES_REPORT_DETAILED_TAG : SALES_REPORT_SIMPLIFIED_TAG,
  );

  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly employeeId = signal('');
  protected readonly turnNumber = signal('');
  protected readonly statusActive = signal(true);
  protected readonly statusCancelled = signal(true);
  protected readonly employees = signal<SalesReportEmployeeOption[]>([]);

  protected readonly state = signal<ReportState>('loading');
  protected readonly result = signal<SalesReportResult | null>(null);
  protected readonly page = signal(1);
  protected readonly pageSize = SALES_REPORT_PAGE_SIZE;
  protected readonly filterError = signal<string | null>(null);
  protected readonly printError = signal<string | null>(null);
  protected readonly emittedAt = signal(new Date());

  protected readonly pageCount = computed(() => {
    const total = this.result()?.totalCount ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  });

  protected readonly statusLabel = salesReportStatusLabel;
  protected readonly itemStatusLabel = salesReportItemStatusLabel;

  ngOnInit(): void {
    const detailed = this.route.snapshot.data['detailed'] === true;
    this.detailed.set(detailed);
    const defaults = salesReportPeriodDefaults();
    this.dateFrom.set(defaults.dateFrom);
    this.dateTo.set(defaults.dateTo);

    if (!this.hasTag(this.requiredTag())) {
      this.state.set('forbidden');
      return;
    }

    this.loadLookups();
    this.loadReport(1);
  }

  protected updateDateFrom(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateFrom.set(input.value);
    }
  }

  protected updateDateTo(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateTo.set(input.value);
    }
  }

  protected updateEmployee(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.employeeId.set(select.value);
    }
  }

  protected updateTurnNumber(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.turnNumber.set(input.value);
    }
  }

  protected updateStatusActive(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.statusActive.set(input.checked);
    }
  }

  protected updateStatusCancelled(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.statusCancelled.set(input.checked);
    }
  }

  protected toggleAllStatuses(): void {
    const all = this.statusActive() && this.statusCancelled();
    this.statusActive.set(!all);
    this.statusCancelled.set(!all);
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
    this.loadReport(this.page());
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }

    return (
      `${this.pad(parsed.getDate())}/${this.pad(parsed.getMonth() + 1)}/${parsed.getFullYear()} ` +
      `${this.pad(parsed.getHours())}:${this.pad(parsed.getMinutes())}:${this.pad(parsed.getSeconds())}`
    );
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const parsed = dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }

    return `${this.pad(parsed.getDate())}/${this.pad(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
  }

  protected formatEmittedAt(): string {
    const now = this.emittedAt();
    return `${this.pad(now.getDate())}/${this.pad(now.getMonth() + 1)}/${now.getFullYear()}`;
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

  protected formatSaleNumber(number: number): string {
    return String(number).padStart(4, '0');
  }

  protected formatRegisterNumber(number: number | null): string {
    return number === null ? '—' : String(number).padStart(2, '0');
  }

  protected formatItemSequence(sequence: number): string {
    return String(sequence).padStart(2, '0');
  }

  protected isCancelled(sale: SalesReportSale): boolean {
    return sale.status === SALES_REPORT_STATUS_CANCELLED;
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

  private loadLookups(): void {
    this.service.getLookups().subscribe({
      next: (lookups) => this.employees.set(lookups.employees),
      error: () => this.employees.set([]),
    });
  }

  private loadReport(page: number): void {
    const filters = this.buildFilters();
    if (filters === null) {
      return;
    }

    this.filterError.set(null);
    this.printError.set(null);
    this.state.set('loading');
    this.service.getReport(this.detailed(), filters, page, this.pageSize).subscribe({
      next: (result) => {
        this.result.set(result);
        this.page.set(result.page);
        this.emittedAt.set(new Date());
        this.state.set(result.items.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.result.set(null);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private buildFilters(): SalesReportFilters | null {
    const dateFrom = this.dateFrom().trim();
    const dateTo = this.dateTo().trim();
    if (dateFrom.length === 0 || dateTo.length === 0) {
      this.filterError.set('Informe o período (data inicial e data final).');
      return null;
    }

    if (dateFrom > dateTo) {
      this.filterError.set('A data final deve ser maior ou igual à data inicial.');
      return null;
    }

    const statuses: number[] = [];
    if (this.statusActive()) {
      statuses.push(SALES_REPORT_STATUS_ACTIVE);
    }

    if (this.statusCancelled()) {
      statuses.push(SALES_REPORT_STATUS_CANCELLED);
    }

    const turnText = this.turnNumber().trim();
    let turnNumber: number | undefined;
    if (turnText.length > 0) {
      const parsed = Number(turnText);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 9_999_999) {
        this.filterError.set('Nº do turno deve ser um número inteiro entre 0 e 9.999.999.');
        return null;
      }

      if (parsed > 0) {
        turnNumber = parsed;
      }
    }

    return {
      dateFrom,
      dateTo,
      employeeId: this.employeeId() || undefined,
      turnNumber,
      statuses,
    };
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private pad(part: number): string {
    return String(part).padStart(2, '0');
  }

  private buildPrintHtml(result: SalesReportResult): string {
    const detailed = this.detailed();
    const header = [
      `<div class="company">${escapeHtml(result.companyName ?? '')}</div>`,
      `<div class="meta"><span>Data: ${escapeHtml(this.formatEmittedAt())}</span>` +
        `<span>Página: ${result.page} de ${this.pageCount()}</span></div>`,
      `<h1>Relatório de Vendas</h1>`,
      `<div class="meta"><span>${escapeHtml(this.reportTypeLabel())}</span>` +
        `<span>Período: ${escapeHtml(this.formatDate(result.dateFrom))} a ` +
        `${escapeHtml(this.formatDate(result.dateTo))}</span></div>`
    ].join('');

    const summary =
      `<table class="summary"><thead><tr>` +
      '<th>Quantidade</th><th>Valor</th><th>Acréscimos</th><th>Descontos</th>' +
      '<th>Devoluções</th><th>Total</th></tr></thead><tbody><tr>' +
      `<td>${result.summary.count}</td>` +
      `<td>${escapeHtml(this.formatMoney(result.summary.amount))}</td>` +
      `<td>${escapeHtml(this.formatMoney(result.summary.increase))}</td>` +
      `<td>${escapeHtml(this.formatMoney(result.summary.discount))}</td>` +
      `<td>${escapeHtml(this.formatMoney(result.summary.returned))}</td>` +
      `<td>${escapeHtml(this.formatMoney(result.summary.netTotal))}</td>` +
      '</tr></tbody></table>';

    const rows: string[] = [];
    for (const sale of result.items) {
      const statusClass = this.isCancelled(sale) ? ' class="cancelled"' : '';
      rows.push(
        '<tr>' +
          `<td>${escapeHtml(this.formatSaleNumber(sale.number))}</td>` +
          `<td>${escapeHtml(this.formatDateTime(sale.soldAt))}</td>` +
          `<td${statusClass}>${escapeHtml(this.statusLabel(sale.status))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(sale.amount))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(sale.increase))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(sale.discount))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(sale.returned))}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(sale.netTotal))}</td>` +
          `<td>${escapeHtml(this.formatRegisterNumber(sale.registerNumber))}</td>` +
          `<td>${escapeHtml(sale.operatorName ?? '')}</td>` +
          `<td>${escapeHtml(sale.pointOfSaleName ?? '')}</td>` +
        '</tr>',
      );

      if (detailed) {
        const itemsRows = sale.items
          .map(
            (item) =>
              '<tr>' +
              `<td>${escapeHtml(this.formatItemSequence(item.sequence))}</td>` +
              `<td class="num">${escapeHtml(this.formatMoney(item.unitPrice))}</td>` +
              `<td>${escapeHtml(item.productName ?? '')}</td>` +
              `<td class="num">${escapeHtml(this.formatQuantity(item.quantity))}</td>` +
              `<td class="num">${escapeHtml(this.formatMoney(item.total))}</td>` +
              `<td>${escapeHtml(this.itemStatusLabel(item.status))}</td>` +
              '</tr>',
          )
          .join('');
        const paymentsRows = sale.payments
          .map(
            (payment) =>
              '<tr>' +
              `<td>${escapeHtml(payment.currencyName ?? '')}</td>` +
              `<td class="num">${escapeHtml(this.formatMoney(payment.amount))}</td>` +
              '</tr>',
          )
          .join('');

        rows.push(
          '<tr class="detail"><td colspan="11">' +
            '<div class="detail-block"><strong>Itens</strong>' +
            '<table><thead><tr><th>Seq.</th><th>Valor Unitário</th><th>Produto</th>' +
            '<th>Quantidade</th><th>Total</th><th>Situação</th></tr></thead>' +
            `<tbody>${itemsRows}</tbody></table></div>` +
            '<div class="detail-block"><strong>Pagamentos</strong>' +
            '<table><thead><tr><th>Moeda</th><th>Valor</th></tr></thead>' +
            `<tbody>${paymentsRows}</tbody></table></div>` +
          '</td></tr>',
        );
      }
    }

    const salesTable =
      '<table class="sales"><thead><tr>' +
      '<th>Seq.</th><th>Data / Hora</th><th>Situação</th><th>Valor</th><th>Acréscimos</th>' +
      '<th>Descontos</th><th>Devoluções</th><th>Total</th><th>Seq. Caixa</th>' +
      '<th>Operador</th><th>Ponto de Venda</th></tr></thead>' +
      `<tbody>${rows.join('')}</tbody></table>`;

    const currencies = result.currencies.length === 0
      ? ''
      : '<div class="currencies"><strong>Detalhamento das Vendas por Moeda</strong>' +
        '<table><thead><tr><th>Moeda</th><th>Valor</th></tr></thead><tbody>' +
        result.currencies
          .map(
            (currency) =>
              '<tr>' +
              `<td>${escapeHtml(currency.currencyName)}</td>` +
              `<td class="num">${escapeHtml(this.formatMoney(currency.total))}</td>` +
              '</tr>',
          )
          .join('') +
        '</tbody></table></div>';

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório de Vendas ${escapeHtml(this.reportTypeLabel())}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; margin: 18px; color: #111; }
  .company { font-size: 13px; font-weight: bold; text-align: center; }
  h1 { font-size: 16px; text-align: center; margin: 6px 0; }
  .meta { display: flex; justify-content: space-between; gap: 16px; margin: 2px 0; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #ccc; padding: 3px 5px; text-align: left; font-size: 11px; }
  th { background: #eee; }
  .num { text-align: right; }
  .cancelled { color: #b3261e; font-weight: bold; }
  .detail td { background: #fafafa; }
  .detail-block { margin: 4px 0 8px; }
  .summary td, .summary th { text-align: right; }
</style>
</head>
<body>
  ${header}
  ${summary}
  ${salesTable}
  ${currencies}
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
