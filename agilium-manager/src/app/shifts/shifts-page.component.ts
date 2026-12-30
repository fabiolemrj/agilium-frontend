import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ShiftCloseDialogComponent } from './shift-close-dialog.component';
import {
  SHIFT_CLOSE_TAG,
  SHIFT_OPEN_TAG,
  ShiftItem,
  formatShiftDate,
  formatShiftDateTime,
  shiftWriteErrorMessage,
} from './shift.models';
import { ShiftService } from './shift.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-shifts-page',
  imports: [RouterLink, ShiftCloseDialogComponent],
  templateUrl: './shifts-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './shifts-page.component.scss'],
})
export class ShiftsPageComponent implements OnInit {
  private readonly directory = inject(ShiftService);
  private readonly auth = inject(AuthService);

  protected readonly shifts = signal<ShiftItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly opening = signal(false);
  protected readonly closeTarget = signal<ShiftItem | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly canOpenShift = computed(() => this.hasTag(SHIFT_OPEN_TAG));
  protected readonly canCloseShift = computed(() => this.hasTag(SHIFT_CLOSE_TAG));
  protected readonly hasOpenShift = computed(() => this.shifts().some((shift) => isOpenShift(shift)));

  protected readonly formatDate = formatShiftDate;
  protected readonly formatDateTime = formatShiftDateTime;
  protected readonly isOpenShift = isOpenShift;

  ngOnInit(): void {
    this.loadPage(1);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected openShift(): void {
    if (this.opening()) {
      return;
    }

    this.opening.set(true);
    this.actionMessage.set(null);
    this.actionError.set(null);
    this.directory.openShift().subscribe({
      next: (result) => {
        this.opening.set(false);
        this.actionMessage.set(
          result.number === null
            ? 'Turno aberto com sucesso!'
            : `Turno nº ${result.number} aberto com sucesso!`,
        );
        this.loadPage(1);
      },
      error: (error: unknown) => {
        this.opening.set(false);
        this.actionError.set(describeError(error));
      },
    });
  }

  protected requestCloseShift(shift: ShiftItem): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
    this.closeTarget.set(shift);
  }

  protected onShiftClosed(): void {
    this.closeTarget.set(null);
    this.actionMessage.set('Turno fechado com sucesso!');
    this.loadPage(this.page());
  }

  protected cancelCloseShift(): void {
    this.closeTarget.set(null);
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  protected updateDateFrom(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateFrom.set(input.value);
      this.loadPage(1);
    }
  }

  protected updateDateTo(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.dateTo.set(input.value);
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

  private loadPage(page: number): void {
    this.state.set('loading');
    this.directory
      .getPage(this.searchText(), this.dateFrom(), this.dateTo(), page, this.pageSize)
      .subscribe({
        next: (result) => {
          this.shifts.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.shifts.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}

function isOpenShift(shift: ShiftItem): boolean {
  return shift.closedAt === null;
}

function describeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { error?: string } | null;
    return shiftWriteErrorMessage(error.status, body?.error);
  }

  return shiftWriteErrorMessage(0);
}
