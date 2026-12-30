import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  CASH_DIFFERENCE_PAGE_SIZE,
  CASH_DIFFERENCE_REPORT_TAG,
  CASH_DIFFERENCE_TYPE_MISSING,
  CashDifferenceEmployeeOption,
  CashDifferenceFilters,
  CashDifferenceItem,
  CashDifferenceResult,
  cashDifferencePeriodDefaults,
} from './cash-difference.models';
import { CashDifferenceService } from './cash-difference.service';

type ReportState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-cash-difference-page',
  imports: [RouterLink],
  templateUrl: './cash-difference-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './cash-difference-page.component.scss'],
})
export class CashDifferencePageComponent implements OnInit {
  private readonly service = inject(CashDifferenceService);
  private readonly auth = inject(AuthService);

  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly employeeId = signal('');
  protected readonly employees = signal<CashDifferenceEmployeeOption[]>([]);

  protected readonly state = signal<ReportState>('loading');
  protected readonly result = signal<CashDifferenceResult | null>(null);
  protected readonly page = signal(1);
  protected readonly pageSize = CASH_DIFFERENCE_PAGE_SIZE;
  protected readonly filterError = signal<string | null>(null);
  protected readonly printError = signal<string | null>(null);
  protected readonly emittedAt = signal(new Date());

  protected readonly pageCount = computed(() => {
    const total = this.result()?.totalCount ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  });

  protected readonly missingType = CASH_DIFFERENCE_TYPE_MISSING;

  ngOnInit(): void {
    if (!this.hasTag(CASH_DIFFERENCE_REPORT_TAG)) {
      this.state.set('forbidden');
      return;
    }

    const defaults = cashDifferencePeriodDefaults();
    this.dateFrom.set(defaults.dateFrom);
    this.dateTo.set(defaults.dateTo);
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

  protected isMissing(item: CashDifferenceItem): boolean {
    return item.type === CASH_DIFFERENCE_TYPE_MISSING;
  }

  protected formatRegisterNumber(number: number): string {
    return String(number).padStart(4, '0');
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

    const pad = (part: number) => String(part).padStart(2, '0');
    return `${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
  }

  protected formatEmittedAt(): string {
    const now = this.emittedAt();
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  }

  protected formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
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
    this.service.getReport(filters, page, this.pageSize).subscribe({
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

  private buildFilters(): CashDifferenceFilters | null {
    const dateFrom = this.dateFrom().trim();
    const dateTo = this.dateTo().trim();
    if (dateFrom.length === 0 || dateTo.length === 0) {
      this.filterError.set('Informe o período de fechamento (data inicial e data final).');
      return null;
    }

    if (dateFrom > dateTo) {
      this.filterError.set('A data final deve ser maior ou igual à data inicial.');
      return null;
    }

    return {
      dateFrom,
      dateTo,
      employeeId: this.employeeId() || undefined,
    };
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private buildPrintHtml(result: CashDifferenceResult): string {
    const header =
      `<div class="company">${escapeHtml(result.companyName ?? '')}</div>` +
      `<div class="meta"><span>Data: ${escapeHtml(this.formatEmittedAt())}</span>` +
      `<span>Página: ${result.page} de ${this.pageCount()}</span></div>` +
      '<h1>Relatório de Diferença de Caixa</h1>' +
      `<div class="meta"><span>Período: ${escapeHtml(this.formatDate(result.dateFrom))} a ` +
      `${escapeHtml(this.formatDate(result.dateTo))}</span></div>`;

    const rows = result.items
      .map(
        (item) =>
          '<tr>' +
          `<td>${escapeHtml(this.formatRegisterNumber(item.registerNumber))}</td>` +
          `<td>${escapeHtml(item.operatorName ?? '')}</td>` +
          `<td class="num">${escapeHtml(this.formatMoney(item.amount))}</td>` +
          `<td${this.isMissing(item) ? ' class="missing"' : ' class="surplus"'}>` +
          `${escapeHtml(item.classification)}</td>` +
          `<td>${escapeHtml(this.formatDateTime(item.openedAt))}</td>` +
          `<td>${escapeHtml(this.formatDateTime(item.closedAt))}</td>` +
          '</tr>',
      )
      .join('');

    const table =
      '<table><thead><tr>' +
      '<th>Sequencial</th><th>Operador</th><th>Valor</th><th>Classificação</th>' +
      '<th>Data/hora Abert.</th><th>Data/hora Fech.</th>' +
      `</tr></thead><tbody>${rows}</tbody></table>`;

    const summary =
      '<div class="summary">' +
      `<span>Caixas: ${result.summary.registerCount}</span>` +
      `<span>Faltando: ${result.summary.missingCount} (${escapeHtml(this.formatMoney(result.summary.totalMissing))})</span>` +
      `<span>Sobrando: ${result.summary.surplusCount} (${escapeHtml(this.formatMoney(result.summary.totalSurplus))})</span>` +
      '</div>';

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório de Diferença de Caixa</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; margin: 18px; color: #111; }
  .company { font-size: 13px; font-weight: bold; text-align: center; }
  h1 { font-size: 16px; text-align: center; margin: 6px 0; }
  .meta { display: flex; justify-content: space-between; gap: 16px; margin: 2px 0; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #ccc; padding: 3px 5px; text-align: left; font-size: 11px; }
  th { background: #eee; }
  .num { text-align: right; }
  .missing { color: #b3261e; font-weight: bold; }
  .surplus { color: #21744f; font-weight: bold; }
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
