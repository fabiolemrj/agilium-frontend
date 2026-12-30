import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../auth.service';
import { ReturnFormDialogComponent } from './return-form-dialog.component';
import { ReturnRecordsDialogComponent } from './return-records-dialog.component';
import {
  RETURN_STATUS_OPEN,
  RETURN_STATUS_REALIZED,
  ReturnListItem,
  returnStatusLabel,
} from './return-directory.models';
import { ReturnDirectoryService } from './return-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1' | '2';
type ReturnAction = 'realizar' | 'cancelar' | 'vale';

const CREATE_RETURN_TAG = 'TAG:2168';
const UPDATE_RETURN_TAG = 'TAG:2171';
const CANCEL_RETURN_TAG = 'TAG:2169';
const REALIZE_RETURN_TAG = 'TAG:2173';
const VOUCHER_RETURN_TAG = 'TAG:2174';

@Component({
  selector: 'app-returns-page',
  imports: [RouterLink, ReturnFormDialogComponent, ReturnRecordsDialogComponent],
  templateUrl: './returns-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './returns-page.component.scss'],
})
export class ReturnsPageComponent implements OnInit {
  private readonly directory = inject(ReturnDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly returns = signal<ReturnListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ returnId: string | null } | null>(null);
  protected readonly recordsTarget = signal<{ returnId: string; label: string } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_RETURN_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_RETURN_TAG));
  protected readonly canCancel = computed(() => this.hasTag(CANCEL_RETURN_TAG));
  protected readonly canRealize = computed(() => this.hasTag(REALIZE_RETURN_TAG));
  protected readonly canVoucher = computed(() => this.hasTag(VOUCHER_RETURN_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canCancel() || this.canRealize() || this.canVoucher(),
  );

  protected readonly statusLabel = returnStatusLabel;
  protected readonly openStatus = RETURN_STATUS_OPEN;
  protected readonly realizedStatus = RETURN_STATUS_REALIZED;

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

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ returnId: null });
  }

  protected openEdit(row: ReturnListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ returnId: row.returnId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected openRecords(row: ReturnListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.recordsTarget.set({
      returnId: row.returnId,
      label: `${row.code} — ${row.reasonName ?? 'devolução'}`,
    });
  }

  protected closeRecords(): void {
    this.recordsTarget.set(null);
  }

  protected onReturnSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Devolução incluída com sucesso.' : 'Devolução atualizada com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected realize(row: ReturnListItem): void {
    if (!window.confirm(`Confirma a realização da devolução ${row.code}?`)) {
      return;
    }

    this.runAction(
      row,
      'realizar',
      this.directory.realize(row.returnId),
      'Devolução realizada com sucesso.',
    );
  }

  protected cancelReturn(row: ReturnListItem): void {
    if (!window.confirm(`Confirma o cancelamento da devolução ${row.code}?`)) {
      return;
    }

    this.runAction(
      row,
      'cancelar',
      this.directory.cancel(row.returnId),
      'Devolução cancelada com sucesso.',
    );
  }

  protected generateVoucher(row: ReturnListItem): void {
    if (!window.confirm(`Confirma a geração do Vale Troca para a devolução ${row.code}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.busyId.set(row.returnId);
    this.directory.generateVoucher(row.returnId).subscribe({
      next: (result) => {
        this.busyId.set(null);
        this.actionMessage.set(
          `Vale troca ${result.code ?? ''} gerado com sucesso para a devolução ${row.code}.`.replace(
            '  ',
            ' ',
          ),
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.actionErrorMessage(error, 'vale'));
      },
    });
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  protected saleLabel(row: ReturnListItem): string {
    const cashier = row.cashierNumber ?? '—';
    const sale = row.saleNumber ?? '—';
    return `Caixa ${cashier} · Venda ${sale}`;
  }

  private runAction(
    row: ReturnListItem,
    action: ReturnAction,
    request$: Observable<unknown>,
    successMessage: string,
  ): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.busyId.set(row.returnId);
    request$.subscribe({
      next: () => {
        this.busyId.set(null);
        this.actionMessage.set(successMessage);
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.actionErrorMessage(error, action));
      },
    });
  }

  private actionErrorMessage(error: unknown, action: ReturnAction): string {
    const verbs: Record<ReturnAction, string> = {
      realizar: 'realizar',
      cancelar: 'cancelar',
      vale: 'gerar o vale troca da',
    };

    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return `Sem permissão para ${verbs[action]} a devolução.`;
      }

      if (error.status === 404) {
        return 'Devolução não encontrada.';
      }

      if (error.status === 409) {
        if (code === 'RETURN_NOT_OPEN') {
          return action === 'cancelar'
            ? 'Somente devoluções com status ABERTA podem ser canceladas.'
            : 'Somente devoluções com status ABERTA podem ser realizadas.';
        }

        if (code === 'RETURN_NOT_REALIZED') {
          return 'Somente devoluções realizadas podem gerar Vale Troca.';
        }

        if (code === 'RETURN_VOUCHER_EXISTS') {
          return 'A devolução selecionada já gerou o Vale Troca.';
        }

        if (code === 'RETURN_WITHOUT_STOCK') {
          return 'Não foi possível realizar: o PDV da venda não possui estoque vinculado.';
        }

        if (code === 'RETURN_ITEM_NOT_ACTIVE') {
          return 'Não foi possível realizar: um item selecionado já foi devolvido.';
        }
      }
    }

    return `Não foi possível ${verbs[action]} a devolução. Tente novamente.`;
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
      })
      .subscribe({
        next: (result) => {
          this.returns.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.returns.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
