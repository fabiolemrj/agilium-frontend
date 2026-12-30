import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { SupplierFormDialogComponent } from './supplier-form-dialog.component';
import {
  SupplierFilters,
  SupplierListItem,
  supplierStatusLabel,
  supplierTaxTypeLabel,
  supplierTypeLabel,
} from './supplier-directory.models';
import { SupplierDirectoryService } from './supplier-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';
type TypeFilter = 'all' | 'F' | 'J';

const CREATE_SUPPLIER_TAG = 'TAG:2026';
const UPDATE_SUPPLIER_TAG = 'TAG:2029';
const DELETE_SUPPLIER_TAG = 'TAG:2027';

@Component({
  selector: 'app-suppliers-page',
  imports: [RouterLink, SupplierFormDialogComponent],
  templateUrl: './suppliers-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './suppliers-page.component.scss'],
})
export class SuppliersPageComponent implements OnInit {
  private readonly directory = inject(SupplierDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly suppliers = signal<SupplierListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ supplierId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_SUPPLIER_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_SUPPLIER_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_SUPPLIER_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly typeLabel = supplierTypeLabel;
  protected readonly statusLabel = supplierStatusLabel;
  protected readonly taxTypeLabel = supplierTaxTypeLabel;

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
    this.formTarget.set({ supplierId: null });
  }

  protected openEdit(supplier: SupplierListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ supplierId: supplier.supplierId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onSupplierSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Fornecedor incluído com sucesso.' : 'Fornecedor atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteSupplier(supplier: SupplierListItem): void {
    const question = `Deseja excluir o fornecedor ${supplier.code} — ${supplier.corporateName}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(supplier.supplierId);
    this.directory.delete(supplier.supplierId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Fornecedor excluído com sucesso.');
        const targetPage =
          this.suppliers().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir fornecedores.';
      }

      if (error.status === 404) {
        return 'Fornecedor não encontrado.';
      }

      if (error.status === 409 && code === 'SUPPLIER_IN_USE') {
        return 'Não é possível excluir: o fornecedor possui vínculos (compras, contas a pagar, produtos ou pedidos).';
      }
    }

    return 'Não foi possível excluir o fornecedor. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    const type = this.typeFilter();
    const filters: SupplierFilters = {
      status: status === 'all' ? undefined : Number(status),
      type: type === 'all' ? undefined : type,
    };
    this.directory.getPage(this.searchText(), page, this.pageSize, filters).subscribe({
      next: (result) => {
        this.suppliers.set(result.items);
        this.page.set(result.page);
        this.totalCount.set(result.totalCount);
        this.state.set(result.items.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.suppliers.set([]);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
