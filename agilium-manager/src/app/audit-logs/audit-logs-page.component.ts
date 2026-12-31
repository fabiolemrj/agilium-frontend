import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  AUDIT_LOG_CLEAR_TAG,
  AUDIT_LOG_EXPORT_TAG,
  AUDIT_LOG_PAGE_SIZE,
  AUDIT_LOG_SEARCH_MAX_LENGTH,
  AUDIT_LOG_USER_MAX_LENGTH,
  AUDIT_LOG_VIEW_TAG,
  AuditErrorDetail,
  AuditErrorItem,
  AuditErrorPage,
  AuditLogDetail,
  AuditLogFilter,
  AuditLogItem,
  AuditLogPage,
  AuditLogTab,
  formatAuditDate,
  formatAuditDateTime,
} from './audit-log.models';
import { AuditLogService } from './audit-log.service';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

const emptyFilter: AuditLogFilter = { search: '', user: '', from: '', to: '' };

@Component({
  selector: 'app-audit-logs-page',
  imports: [RouterLink],
  templateUrl: './audit-logs-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './audit-logs-page.component.scss'],
})
export class AuditLogsPageComponent implements OnInit {
  private readonly service = inject(AuditLogService);
  private readonly auth = inject(AuthService);

  protected readonly state = signal<PageState>('loading');
  protected readonly activeTab = signal<AuditLogTab>('system');
  protected readonly searchText = signal('');
  protected readonly userText = signal('');
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly appliedFilter = signal<AuditLogFilter>({ ...emptyFilter });
  protected readonly page = signal(1);
  protected readonly result = signal<AuditLogPage | AuditErrorPage | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly detail = signal<AuditLogDetail | AuditErrorDetail | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal<string | null>(null);
  protected readonly clearConfirmOpen = signal(false);
  protected readonly clearing = signal(false);

  protected readonly maxSearchLength = AUDIT_LOG_SEARCH_MAX_LENGTH;
  protected readonly maxUserLength = AUDIT_LOG_USER_MAX_LENGTH;
  protected readonly pageSize = AUDIT_LOG_PAGE_SIZE;

  protected readonly canView = computed(() => this.hasPermission(AUDIT_LOG_VIEW_TAG));
  protected readonly canClear = computed(() => this.hasPermission(AUDIT_LOG_CLEAR_TAG));
  protected readonly canExport = computed(() => this.hasPermission(AUDIT_LOG_EXPORT_TAG));

  protected readonly logItems = computed<AuditLogItem[]>(() => {
    const result = this.result();
    return result && this.activeTab() === 'system' ? (result as AuditLogPage).items : [];
  });
  protected readonly errorItems = computed<AuditErrorItem[]>(() => {
    const result = this.result();
    return result && this.activeTab() === 'errors' ? (result as AuditErrorPage).items : [];
  });
  protected readonly totalCount = computed(() => this.result()?.totalCount ?? 0);
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalCount() / AUDIT_LOG_PAGE_SIZE)),
  );
  protected readonly hasPrevious = computed(() => this.page() > 1);
  protected readonly hasNext = computed(() => this.page() < this.totalPages());

  ngOnInit(): void {
    if (!this.canView()) {
      this.state.set('forbidden');
      return;
    }

    this.load();
  }

  protected selectTab(tab: AuditLogTab): void {
    if (this.activeTab() === tab) {
      return;
    }

    this.activeTab.set(tab);
    this.page.set(1);
    this.feedback.set(null);
    this.actionError.set(null);
    this.closeDetail();
    this.load();
  }

  protected updateSearch(event: Event): void {
    this.searchText.set(this.readValue(event));
  }

  protected updateUser(event: Event): void {
    this.userText.set(this.readValue(event));
  }

  protected updateFrom(event: Event): void {
    this.fromDate.set(this.readValue(event));
  }

  protected updateTo(event: Event): void {
    this.toDate.set(this.readValue(event));
  }

  protected applyFilters(event?: Event): void {
    event?.preventDefault();
    this.appliedFilter.set({
      search: this.searchText().trim(),
      user: this.userText().trim(),
      from: this.fromDate(),
      to: this.toDate(),
    });
    this.feedback.set(null);
    this.actionError.set(null);
    this.page.set(1);
    this.load();
  }

  protected clearFilters(): void {
    this.searchText.set('');
    this.userText.set('');
    this.fromDate.set('');
    this.toDate.set('');
    this.appliedFilter.set({ ...emptyFilter });
    this.feedback.set(null);
    this.actionError.set(null);
    this.page.set(1);
    this.load();
  }

  protected reload(): void {
    this.errorMessage.set(null);
    this.load();
  }

  protected previousPage(): void {
    if (!this.hasPrevious()) {
      return;
    }

    this.page.update((page) => page - 1);
    this.load();
  }

  protected nextPage(): void {
    if (!this.hasNext()) {
      return;
    }

    this.page.update((page) => page + 1);
    this.load();
  }

  protected openDetail(id: number): void {
    this.detailOpen.set(true);
    this.detail.set(null);
    this.detailError.set(null);
    this.detailLoading.set(true);
    this.service.getDetail(this.activeTab(), id).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.detailLoading.set(false);
      },
      error: () => {
        this.detailError.set('Não foi possível carregar o detalhe do registro.');
        this.detailLoading.set(false);
      },
    });
  }

  protected closeDetail(): void {
    this.detailOpen.set(false);
    this.detail.set(null);
    this.detailError.set(null);
    this.detailLoading.set(false);
  }

  protected requestClear(): void {
    this.actionError.set(null);
    this.clearConfirmOpen.set(true);
  }

  protected cancelClear(): void {
    if (this.clearing()) {
      return;
    }

    this.clearConfirmOpen.set(false);
  }

  protected confirmClear(): void {
    if (this.clearing()) {
      return;
    }

    this.clearing.set(true);
    this.actionError.set(null);
    this.service.clear().subscribe({
      next: (result) => {
        this.clearing.set(false);
        this.clearConfirmOpen.set(false);
        this.saveBlob(
          result.fileName,
          new Blob([result.content], { type: 'text/plain;charset=utf-8' }),
        );
        this.feedback.set(
          `${result.deleted} registro(s) anteriores a ${formatAuditDate(result.cutoffDate)} ` +
            'foram exportados e removidos.',
        );
        this.page.set(1);
        this.load();
      },
      error: (error: unknown) => {
        this.clearing.set(false);
        this.clearConfirmOpen.set(false);
        this.actionError.set(
          this.describeError(error, 'Não foi possível limpar o log do sistema.'),
        );
      },
    });
  }

  protected exportCsv(): void {
    this.actionError.set(null);
    this.service.exportCsv(this.appliedFilter()).subscribe({
      next: (response) => {
        const fileName =
          this.readFileName(response.headers.get('Content-Disposition')) ?? 'log_sistema.csv';
        this.saveBlob(fileName, response.body ?? new Blob([]));
        this.feedback.set(`Lista exportada para ${fileName}.`);
      },
      error: (error: unknown) => {
        this.actionError.set(this.describeError(error, 'Não foi possível exportar a lista de logs.'));
      },
    });
  }

  protected dateTime(date: string | null, time: string | null): string {
    return formatAuditDateTime(date, time);
  }

  protected detailDescription(): string {
    const record = this.detail();
    if (!record) {
      return '—';
    }

    return 'description' in record ? (record.description ?? '—') : (record.error ?? '—');
  }

  protected detailKind(): string {
    const record = this.detail();
    return record && 'kind' in record ? (record.kind ?? '') : '';
  }

  protected detailSql(): string {
    return this.detail()?.sql ?? '';
  }

  protected detailOperatingSystem(): string {
    const record = this.detail();
    return record && 'operatingSystem' in record ? (record.operatingSystem ?? '') : '';
  }

  private load(): void {
    this.state.set('loading');
    this.service
      .getPage(this.activeTab(), this.appliedFilter(), this.page(), AUDIT_LOG_PAGE_SIZE)
      .subscribe({
        next: (result) => {
          this.result.set(result);
          this.state.set('ready');
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            this.describeError(error, 'Não foi possível carregar o log do sistema. Tente novamente.'),
          );
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }

  private readValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
  }

  private describeError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }

    if (error.status === 0) {
      return 'Não foi possível conectar à API do Manager.';
    }

    if (error.status === 503) {
      return 'A API do Manager está temporariamente indisponível.';
    }

    return fallback;
  }

  private readFileName(disposition: string | null): string | null {
    if (!disposition) {
      return null;
    }

    const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(disposition);
    return match ? decodeURIComponent(match[1].replace(/"/g, '')) : null;
  }

  private saveBlob(fileName: string, blob: Blob): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  private hasPermission(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}
