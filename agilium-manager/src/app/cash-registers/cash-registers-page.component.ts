import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CashRegisterItem,
  CashRegisterStatusFilter,
  cashRegisterStatusLabel,
  formatCashDateTime,
} from './cash-register.models';
import { CashRegisterService } from './cash-register.service';
import { CashRegisterRecordsDialogComponent } from './cash-register-records-dialog.component';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-cash-registers-page',
  imports: [RouterLink, CurrencyPipe, CashRegisterRecordsDialogComponent],
  templateUrl: './cash-registers-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './cash-registers-page.component.scss'],
})
export class CashRegistersPageComponent implements OnInit {
  private readonly directory = inject(CashRegisterService);

  protected readonly registers = signal<CashRegisterItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<CashRegisterStatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly recordsTarget = signal<CashRegisterItem | null>(null);

  protected readonly statusLabel = cashRegisterStatusLabel;
  protected readonly formatDateTime = formatCashDateTime;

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
      this.statusFilter.set(select.value as CashRegisterStatusFilter);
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

  protected openRecords(register: CashRegisterItem): void {
    this.recordsTarget.set(register);
  }

  protected closeRecords(): void {
    this.recordsTarget.set(null);
  }

  protected openCashRegisterLabel(register: CashRegisterItem): string {
    return `Caixa ${register.number} — ${register.operatorName}`;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    this.directory
      .getPage(this.searchText(), this.statusFilter(), page, this.pageSize)
      .subscribe({
        next: (result) => {
          this.registers.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.registers.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
