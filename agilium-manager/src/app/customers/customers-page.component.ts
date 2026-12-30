import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CustomerFormDialogComponent } from './customer-form-dialog.component';
import {
  CustomerFilters,
  CustomerListItem,
  customerStatusLabel,
  customerTypeLabel,
} from './customer-directory.models';
import { CustomerDirectoryService } from './customer-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';
type TypeFilter = 'all' | 'F' | 'J';

const CREATE_CUSTOMER_TAG = 'TAG:2020';
const UPDATE_CUSTOMER_TAG = 'TAG:2023';
const DELETE_CUSTOMER_TAG = 'TAG:2021';

@Component({
  selector: 'app-customers-page',
  imports: [RouterLink, CustomerFormDialogComponent],
  templateUrl: './customers-page.component.html',
  styleUrl: '../shared/directory-page.scss',
})
export class CustomersPageComponent implements OnInit {
  private readonly directory = inject(CustomerDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly customers = signal<CustomerListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ clientId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_CUSTOMER_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_CUSTOMER_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_CUSTOMER_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly typeLabel = customerTypeLabel;
  protected readonly statusLabel = customerStatusLabel;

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

  protected updateTypeFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.typeFilter.set(select.value as TypeFilter);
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
    this.formTarget.set({ clientId: null });
  }

  protected openEdit(customer: CustomerListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ clientId: customer.clientId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onCustomerSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Cliente incluído com sucesso.' : 'Cliente atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteCustomer(customer: CustomerListItem): void {
    const question = `Deseja excluir o cliente ${customer.code} — ${customer.name}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(customer.clientId);
    this.directory.delete(customer.clientId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Cliente excluído com sucesso.');
        const targetPage =
          this.customers().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir clientes.';
      }

      if (error.status === 404) {
        return 'Cliente não encontrado.';
      }

      if (error.status === 409 && code === 'CLIENT_IN_USE') {
        return 'Não é possível excluir: o cliente possui vínculos (vendas, pedidos, devoluções ou títulos).';
      }
    }

    return 'Não foi possível excluir o cliente. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    const type = this.typeFilter();
    const filters: CustomerFilters = {
      status: status === 'all' ? undefined : Number(status),
      type: type === 'all' ? undefined : type,
    };
    this.directory.getPage(this.searchText(), page, this.pageSize, filters).subscribe({
      next: (result) => {
        this.customers.set(result.items);
        this.page.set(result.page);
        this.totalCount.set(result.totalCount);
        this.state.set(result.items.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.customers.set([]);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
