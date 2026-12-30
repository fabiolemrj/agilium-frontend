import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { FinancialCategoryFormDialogComponent } from './financial-category-form-dialog.component';
import {
  FinancialCategoryItem,
  financialCategoryStatusLabel,
} from './financial-category.models';
import { FinancialCategoryService } from './financial-category.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_CATEGORY_TAG = 'TAG:2096';
const UPDATE_CATEGORY_TAG = 'TAG:2099';
const DELETE_CATEGORY_TAG = 'TAG:2097';

@Component({
  selector: 'app-financial-categories-page',
  imports: [RouterLink, FinancialCategoryFormDialogComponent],
  templateUrl: './financial-categories-page.component.html',
  styleUrl: '../shared/directory-page.scss',
})
export class FinancialCategoriesPageComponent implements OnInit {
  private readonly directory = inject(FinancialCategoryService);
  private readonly auth = inject(AuthService);

  protected readonly categories = signal<FinancialCategoryItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ categoryId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_CATEGORY_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_CATEGORY_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_CATEGORY_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = financialCategoryStatusLabel;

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
    this.formTarget.set({ categoryId: null });
  }

  protected openEdit(category: FinancialCategoryItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ categoryId: category.id });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onCategorySaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Categoria incluída com sucesso.' : 'Categoria atualizada com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteCategory(category: FinancialCategoryItem): void {
    if (!window.confirm(`Deseja excluir a categoria ${category.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(category.id);
    this.directory.delete(category.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Categoria excluída com sucesso.');
        const targetPage =
          this.categories().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir categorias financeiras.';
      }

      if (error.status === 404) {
        return 'Categoria não encontrada.';
      }

      if (error.status === 409 && code === 'FINANCIAL_CATEGORY_IN_USE') {
        return 'Não é possível excluir: a categoria está vinculada a contas a pagar ou a receber.';
      }
    }

    return 'Não foi possível excluir a categoria. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, status === 'all' ? undefined : Number(status))
      .subscribe({
        next: (result) => {
          this.categories.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.categories.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
