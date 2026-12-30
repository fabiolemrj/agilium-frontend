import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { UnitFormDialogComponent } from './unit-form-dialog.component';
import { UnitListItem, unitStatusLabel } from './unit-directory.models';
import { UnitDirectoryService } from './unit-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_UNIT_TAG = 'TAG:2007';
const UPDATE_UNIT_TAG = 'TAG:2010';
const DELETE_UNIT_TAG = 'TAG:2008';

@Component({
  selector: 'app-units-page',
  imports: [RouterLink, UnitFormDialogComponent],
  templateUrl: './units-page.component.html',
  styleUrl: '../shared/directory-page.scss',
})
export class UnitsPageComponent implements OnInit {
  private readonly directory = inject(UnitDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly units = signal<UnitListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ unitId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_UNIT_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_UNIT_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_UNIT_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = unitStatusLabel;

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
    this.formTarget.set({ unitId: null });
  }

  protected openEdit(unit: UnitListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ unitId: unit.unitId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onUnitSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Unidade incluída com sucesso.' : 'Unidade atualizada com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteUnit(unit: UnitListItem): void {
    const question = `Deseja excluir a unidade ${unit.sigla} — ${unit.description}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(unit.unitId);
    this.directory.delete(unit.unitId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Unidade excluída com sucesso.');
        const targetPage =
          this.units().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir unidades.';
      }

      if (error.status === 404) {
        return 'Unidade não encontrada.';
      }

      if (error.status === 409 && code === 'UNIT_IN_USE') {
        return 'Não é possível excluir: a unidade está vinculada a produtos (unidade de compra/venda).';
      }
    }

    return 'Não foi possível excluir a unidade. Tente novamente.';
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
          this.units.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.units.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
