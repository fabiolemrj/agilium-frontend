import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { PlanAccountFormDialogComponent } from './plan-account-form-dialog.component';
import {
  PlanAccountItem,
  PlanAccountMovement,
  planAccountStatusLabel,
  planAccountTypeLabel,
} from './plan-account.models';
import { PlanAccountService } from './plan-account.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type MovementsState = 'idle' | 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';
type TypeFilter = 'all' | '1' | '2';

const CREATE_TAG = 'TAG:2074';
const DELETE_TAG = 'TAG:2075';
const UPDATE_TAG = 'TAG:2077';
const REFRESH_TAG = 'TAG:2078';
const MOVEMENTS_PAGE_SIZE = 20;

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function currentMonthRange(reference: Date = new Date()): { from: string; to: string } {
  return {
    from: toIsoDate(new Date(reference.getFullYear(), reference.getMonth(), 1)),
    to: toIsoDate(new Date(reference.getFullYear(), reference.getMonth() + 1, 0)),
  };
}

@Component({
  selector: 'app-plan-accounts-page',
  imports: [RouterLink, CurrencyPipe, PlanAccountFormDialogComponent],
  templateUrl: './plan-accounts-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './plan-accounts-page.component.scss'],
})
export class PlanAccountsPageComponent implements OnInit {
  private readonly accounts = inject(PlanAccountService);
  private readonly auth = inject(AuthService);

  protected readonly items = signal<PlanAccountItem[]>([]);
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly collapsed = signal<Set<string>>(new Set());

  protected readonly formTarget = signal<{ accountId: string | null; parentId: string | null } | null>(
    null,
  );
  protected readonly selected = signal<PlanAccountItem | null>(null);
  protected readonly movements = signal<PlanAccountMovement[]>([]);
  protected readonly movementsState = signal<MovementsState>('idle');
  protected readonly movementsPage = signal(1);
  protected readonly movementsPageSize = MOVEMENTS_PAGE_SIZE;
  protected readonly movementsTotalCount = signal(0);
  protected readonly movementsTotalDebit = signal(0);
  protected readonly movementsTotalCredit = signal(0);
  protected readonly movementsBalance = signal(0);
  protected readonly movementFrom = signal('');
  protected readonly movementTo = signal('');

  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly refreshingId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.hasTag(CREATE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_TAG));
  protected readonly canRefresh = computed(() => this.hasTag(REFRESH_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canDelete() || this.canRefresh(),
  );

  protected readonly typeLabel = planAccountTypeLabel;
  protected readonly statusLabel = planAccountStatusLabel;

  protected readonly filteredItems = computed(() => {
    const rows = this.items();
    const search = this.searchText().trim().toLowerCase();
    const type = this.typeFilter();
    if (search.length === 0 && type === 'all') {
      return rows;
    }

    const matches = new Set(
      rows
        .filter((row) => {
          const matchesSearch =
            search.length === 0
            || row.code.toLowerCase().includes(search)
            || row.name.toLowerCase().includes(search);
          const matchesType = type === 'all' || row.type === (type === '1' ? 'debit' : 'credit');
          return matchesSearch && matchesType;
        })
        .map((row) => row.id),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    const keep = new Set(matches);
    for (const id of matches) {
      let parentId = byId.get(id)?.parentId ?? null;
      while (parentId) {
        keep.add(parentId);
        parentId = byId.get(parentId)?.parentId ?? null;
      }
    }

    return rows.filter((row) => keep.has(row.id));
  });

  protected readonly visibleItems = computed(() => {
    const rows = this.filteredItems();
    const collapsed = this.collapsed();
    if (collapsed.size === 0) {
      return rows;
    }

    const byId = new Map(rows.map((row) => [row.id, row]));
    return rows.filter((row) => {
      let parentId = row.parentId;
      while (parentId) {
        if (collapsed.has(parentId)) {
          return false;
        }

        parentId = byId.get(parentId)?.parentId ?? null;
      }

      return true;
    });
  });

  protected readonly movementsPageCount = computed(() =>
    Math.max(1, Math.ceil(this.movementsTotalCount() / this.movementsPageSize)),
  );

  ngOnInit(): void {
    const range = currentMonthRange();
    this.movementFrom.set(range.from);
    this.movementTo.set(range.to);
    this.loadTree();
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
      this.loadTree();
    }
  }

  protected updateTypeFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.typeFilter.set(select.value as TypeFilter);
    }
  }

  protected expandAll(): void {
    this.collapsed.set(new Set());
  }

  protected collapseAll(): void {
    this.collapsed.set(
      new Set(this.items().filter((item) => item.hasChildren).map((item) => item.id)),
    );
  }

  protected toggleExpand(item: PlanAccountItem): void {
    if (!item.hasChildren) {
      return;
    }

    this.collapsed.update((current) => {
      const next = new Set(current);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }

      return next;
    });
  }

  protected isCollapsed(item: PlanAccountItem): boolean {
    return this.collapsed().has(item.id);
  }

  protected selectAccount(item: PlanAccountItem): void {
    this.selected.set(item);
    this.movementsPage.set(1);
    this.loadMovements();
  }

  protected updateMovementFrom(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.movementFrom.set(input.value);
    }
  }

  protected updateMovementTo(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.movementTo.set(input.value);
    }
  }

  protected submitMovements(event: Event): void {
    event.preventDefault();
    this.movementsPage.set(1);
    this.loadMovements();
  }

  protected previousMovementsPage(): void {
    if (this.movementsPage() > 1) {
      this.movementsPage.update((page) => page - 1);
      this.loadMovements();
    }
  }

  protected nextMovementsPage(): void {
    if (this.movementsPage() < this.movementsPageCount()) {
      this.movementsPage.update((page) => page + 1);
      this.loadMovements();
    }
  }

  protected openCreate(parentId: string | null = null): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ accountId: null, parentId });
  }

  protected openEdit(item: PlanAccountItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ accountId: item.id, parentId: null });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onAccountSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(created ? 'Conta incluída com sucesso.' : 'Conta atualizada com sucesso.');
    if (created) {
      this.collapsed.set(new Set());
    }

    this.loadTree(this.selected()?.id ?? null);
  }

  protected deleteAccount(item: PlanAccountItem): void {
    if (!window.confirm(`Deseja excluir a conta ${item.code} ${item.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(item.id);
    this.accounts.delete(item.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Conta excluída com sucesso.');
        if (this.selected()?.id === item.id) {
          this.selected.set(null);
          this.movements.set([]);
          this.movementsState.set('idle');
        }

        this.loadTree(this.selected()?.id ?? null);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  protected refreshBalance(): void {
    const account = this.selected();
    if (!account) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.refreshingId.set(account.id);
    this.accounts.refreshBalance(account.id).subscribe({
      next: (result) => {
        this.refreshingId.set(null);
        this.actionMessage.set(
          `Saldo atualizado para ${result.updatedAccounts} conta(s).`,
        );
        this.loadTree(account.id);
        this.loadMovements();
      },
      error: (error: unknown) => {
        this.refreshingId.set(null);
        this.actionError.set(this.refreshErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir contas do plano de contas.';
      }

      if (error.status === 404) {
        return 'Conta não encontrada.';
      }

      if (error.status === 409 && code === 'PLAN_ACCOUNT_HAS_CHILDREN') {
        return 'Não é possível excluir: a conta possui contas filhas.';
      }

      if (error.status === 409 && code === 'PLAN_ACCOUNT_IN_USE') {
        return 'Não é possível excluir: a conta está vinculada a lançamentos, saldos ou contas a pagar/receber.';
      }
    }

    return 'Não foi possível excluir a conta. Tente novamente.';
  }

  private refreshErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para atualizar saldos do plano de contas.';
      }

      if (error.status === 404) {
        return 'Conta não encontrada.';
      }

      if (error.status === 503) {
        return 'Banco de dados indisponível. Tente novamente mais tarde.';
      }
    }

    return 'Não foi possível atualizar o saldo da conta. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  protected loadTree(selectId: string | null = null): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.accounts
      .getTree(status === 'all' ? undefined : Number(status))
      .subscribe({
        next: (items) => {
          this.items.set(items);
          this.state.set(items.length === 0 ? 'empty' : 'ready');
          if (selectId) {
            const updated = items.find((item) => item.id === selectId) ?? null;
            if (updated) {
              this.selected.set(updated);
            }
          }
        },
        error: (error: unknown) => {
          this.items.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }

  protected loadMovements(): void {
    const account = this.selected();
    if (!account) {
      return;
    }

    this.movementsState.set('loading');
    this.accounts
      .getMovements(
        account.id,
        this.movementFrom(),
        this.movementTo(),
        this.movementsPage(),
        this.movementsPageSize,
      )
      .subscribe({
        next: (result) => {
          this.movements.set(result.items);
          this.movementsTotalCount.set(result.totalCount);
          this.movementsTotalDebit.set(result.totalDebit);
          this.movementsTotalCredit.set(result.totalCredit);
          this.movementsBalance.set(result.balance);
          this.movementsState.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.movements.set([]);
          this.movementsTotalCount.set(0);
          this.movementsState.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
