import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { VoucherCouponDialogComponent } from './voucher-coupon-dialog.component';
import { VoucherFormDialogComponent } from './voucher-form-dialog.component';
import {
  VOUCHER_CANCEL_TAG,
  VOUCHER_CREATE_TAG,
  VOUCHER_PRINT_TAG,
  VOUCHER_STATUS_ACTIVE,
  VOUCHER_STATUS_USED,
  VOUCHER_TYPE_EXCHANGE,
  VOUCHER_UPDATE_TAG,
  VoucherListItem,
  voucherStatusLabel,
  voucherTypeLabel,
} from './voucher.models';
import { VoucherService } from './voucher.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1' | '2';

@Component({
  selector: 'app-vouchers-page',
  imports: [RouterLink, VoucherFormDialogComponent, VoucherCouponDialogComponent],
  templateUrl: './vouchers-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './vouchers-page.component.scss'],
})
export class VouchersPageComponent implements OnInit {
  private readonly service = inject(VoucherService);
  private readonly auth = inject(AuthService);

  protected readonly vouchers = signal<VoucherListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ voucherId: string | null } | null>(null);
  protected readonly couponTarget = signal<{ voucherId: string; label: string } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly cancellingId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.hasTag(VOUCHER_CREATE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(VOUCHER_UPDATE_TAG));
  protected readonly canCancel = computed(() => this.hasTag(VOUCHER_CANCEL_TAG));
  protected readonly canPrint = computed(() => this.hasTag(VOUCHER_PRINT_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canCancel() || this.canPrint(),
  );

  protected readonly statusLabel = voucherStatusLabel;
  protected readonly typeLabel = voucherTypeLabel;
  protected readonly activeStatus = VOUCHER_STATUS_ACTIVE;
  protected readonly usedStatus = VOUCHER_STATUS_USED;
  protected readonly cancelledStatus = 0;
  protected readonly exchangeType = VOUCHER_TYPE_EXCHANGE;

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
    this.formTarget.set({ voucherId: null });
  }

  protected openEdit(voucher: VoucherListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ voucherId: voucher.voucherId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onVoucherSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Vale incluído com sucesso.' : 'Vale atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected openCoupon(voucher: VoucherListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.couponTarget.set({
      voucherId: voucher.voucherId,
      label: `${voucher.code} - ${voucherTypeLabel(voucher.type)}`,
    });
  }

  protected closeCoupon(): void {
    this.couponTarget.set(null);
  }

  protected cancelVoucher(voucher: VoucherListItem): void {
    if (!window.confirm('Confirma o cancelamento do Vale selecionado?')) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.cancellingId.set(voucher.voucherId);
    this.service.cancel(voucher.voucherId).subscribe({
      next: () => {
        this.cancellingId.set(null);
        this.actionMessage.set('Vale cancelado com sucesso.');
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.cancellingId.set(null);
        this.actionError.set(this.cancelErrorMessage(error, voucher));
      },
    });
  }

  protected canEdit(voucher: VoucherListItem): boolean {
    return (
      this.canUpdate() &&
      voucher.status === VOUCHER_STATUS_ACTIVE &&
      voucher.type !== VOUCHER_TYPE_EXCHANGE
    );
  }

  protected canCancelRow(voucher: VoucherListItem): boolean {
    return this.canCancel() && voucher.status === VOUCHER_STATUS_ACTIVE;
  }

  protected canPrintRow(voucher: VoucherListItem): boolean {
    return this.canPrint() && voucher.status === VOUCHER_STATUS_ACTIVE;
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
      `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
    );
  }

  protected formatCurrency(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private cancelErrorMessage(error: unknown, voucher: VoucherListItem): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para cancelar vales.';
      }

      if (error.status === 404) {
        return 'Vale não encontrado.';
      }

      if (error.status === 409 && code === 'VOUCHER_ALREADY_USED') {
        return `O Vale nº ${voucher.code} já foi utilizado e não pode ser cancelado.`;
      }
    }

    return 'Não foi possível cancelar o vale. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private applyDateFilter(): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (!(from.length > 0 && to.length > 0 && from > to)) {
      this.actionError.set(null);
    }

    this.loadPage(1);
  }

  private loadPage(page: number): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (from.length > 0 && to.length > 0 && from > to) {
      this.actionError.set('A data final deve ser maior ou igual à data inicial.');
      return;
    }

    this.state.set('loading');
    const status = this.statusFilter();
    this.service
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
        dateFrom: from.trim() || undefined,
        dateTo: to.trim() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.vouchers.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.vouchers.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
