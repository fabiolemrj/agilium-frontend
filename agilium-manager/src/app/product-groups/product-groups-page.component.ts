import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ProductGroupFormDialogComponent } from './product-group-form-dialog.component';
import { ProductSubGroupsDialogComponent } from './product-subgroups-dialog.component';
import {
  ProductGroupListItem,
  productGroupStatusLabel,
} from './product-group-directory.models';
import { ProductGroupDirectoryService } from './product-group-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_GROUP_TAG = 'TAG:2012';
const UPDATE_GROUP_TAG = 'TAG:2015';
const DELETE_GROUP_TAG = 'TAG:2013';

@Component({
  selector: 'app-product-groups-page',
  imports: [RouterLink, ProductGroupFormDialogComponent, ProductSubGroupsDialogComponent],
  templateUrl: './product-groups-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './product-groups-page.component.scss'],
})
export class ProductGroupsPageComponent implements OnInit {
  private readonly directory = inject(ProductGroupDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly groups = signal<ProductGroupListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ groupId: string | null } | null>(null);
  protected readonly subgroupsTarget = signal<{ groupId: string; label: string } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_GROUP_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_GROUP_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_GROUP_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = productGroupStatusLabel;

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
    this.formTarget.set({ groupId: null });
  }

  protected openEdit(group: ProductGroupListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ groupId: group.id });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected openSubGroups(group: ProductGroupListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.subgroupsTarget.set({
      groupId: group.id,
      label: `${group.code} — ${group.name}`,
    });
  }

  protected closeSubGroups(): void {
    this.subgroupsTarget.set(null);
  }

  protected onSubGroupsChanged(): void {
    this.loadPage(this.page());
  }

  protected onGroupSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Grupo incluído com sucesso.' : 'Grupo atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteGroup(group: ProductGroupListItem): void {
    if (!window.confirm(`Deseja excluir o grupo ${group.code} — ${group.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(group.id);
    this.directory.delete(group.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Grupo excluído com sucesso.');
        const targetPage =
          this.groups().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir grupos.';
      }

      if (error.status === 404) {
        return 'Grupo não encontrado.';
      }

      if (error.status === 409 && code === 'PRODUCT_GROUP_IN_USE') {
        return 'Não é possível excluir: o grupo está associado a produtos ou possui subgrupos.';
      }
    }

    return 'Não foi possível excluir o grupo. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(
        this.searchText(),
        page,
        this.pageSize,
        status === 'all' ? undefined : Number(status),
      )
      .subscribe({
        next: (result) => {
          this.groups.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.groups.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
