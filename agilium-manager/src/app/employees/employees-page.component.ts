import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { EmployeeFormDialogComponent } from './employee-form-dialog.component';
import {
  EmployeeListItem,
  employeeShiftLabel,
  employeeStatusLabel,
} from './employee-directory.models';
import { EmployeeDirectoryService } from './employee-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_EMPLOYEE_TAG = 'TAG:2032';
const UPDATE_EMPLOYEE_TAG = 'TAG:2035';
const DELETE_EMPLOYEE_TAG = 'TAG:2033';

@Component({
  selector: 'app-employees-page',
  imports: [RouterLink, EmployeeFormDialogComponent],
  templateUrl: './employees-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './employees-page.component.scss'],
})
export class EmployeesPageComponent implements OnInit {
  private readonly directory = inject(EmployeeDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly employees = signal<EmployeeListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ employeeId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_EMPLOYEE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_EMPLOYEE_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_EMPLOYEE_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = employeeStatusLabel;
  protected readonly shiftLabel = employeeShiftLabel;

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
    this.formTarget.set({ employeeId: null });
  }

  protected openEdit(employee: EmployeeListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ employeeId: employee.employeeId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onEmployeeSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Funcionário incluído com sucesso.' : 'Funcionário atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteEmployee(employee: EmployeeListItem): void {
    if (!window.confirm(`Deseja excluir o funcionário ${employee.code} — ${employee.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(employee.employeeId);
    this.directory.delete(employee.employeeId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Funcionário excluído com sucesso.');
        const targetPage =
          this.employees().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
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
        return 'Sem permissão para excluir funcionários.';
      }

      if (error.status === 404) {
        return 'Funcionário não encontrado.';
      }

      if (error.status === 409 && code === 'EMPLOYEE_IN_USE') {
        return 'Não é possível excluir: o funcionário está vinculado a caixas ou pedidos.';
      }
    }

    return 'Não foi possível excluir o funcionário. Tente novamente.';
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
          this.employees.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.employees.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
