import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CompanyFormDialogComponent } from './company-form-dialog.component';
import { CompanySummary, CompanyUsers } from './company-directory.models';
import { CompanyDirectoryService } from './company-directory.service';

type ListState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type UsersState = 'idle' | 'loading' | 'ready' | 'forbidden' | 'error';

const CREATE_COMPANY_TAG = 'TAG:2002';
const UPDATE_COMPANY_TAG = 'TAG:2005';
const DELETE_COMPANY_TAG = 'TAG:2003';

@Component({
  selector: 'app-companies-page',
  imports: [RouterLink, CompanyFormDialogComponent],
  templateUrl: './companies-page.component.html',
  styleUrl: './companies-page.component.scss',
})
export class CompaniesPageComponent implements OnInit {
  private readonly directory = inject(CompanyDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly companies = signal<CompanySummary[]>([]);
  protected readonly listState = signal<ListState>('loading');
  protected readonly selectedCompanyId = signal<string | null>(null);
  protected readonly companyUsers = signal<CompanyUsers | null>(null);
  protected readonly usersState = signal<UsersState>('idle');
  protected readonly formTarget = signal<{ companyId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.hasTag(CREATE_COMPANY_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_COMPANY_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_COMPANY_TAG));

  ngOnInit(): void {
    this.loadCompanies();
  }

  protected selectCompany(companyId: string): void {
    this.selectedCompanyId.set(companyId);
    this.loadUsers(companyId);
  }

  protected retryList(): void {
    this.loadCompanies();
  }

  protected retryUsers(): void {
    const companyId = this.selectedCompanyId();
    if (companyId) {
      this.loadUsers(companyId);
    }
  }

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ companyId: null });
  }

  protected openEdit(companyId: string): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ companyId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onCompanySaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Empresa incluída com sucesso.' : 'Empresa atualizada com sucesso.',
    );
    this.loadCompanies();
  }

  protected deleteCompany(companyId: string): void {
    const company = this.companies().find((item) => item.companyId === companyId);
    const label = company?.displayName || companyId;
    if (!window.confirm(`Deseja excluir a empresa ${label}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(companyId);
    this.directory.remove(companyId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Empresa excluída com sucesso.');
        this.loadCompanies();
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
        return 'Sem permissão para excluir empresas.';
      }

      if (error.status === 404) {
        return 'Empresa não encontrada.';
      }

      if (error.status === 409 && code === 'COMPANY_IN_USE') {
        return 'Não é possível excluir: a empresa possui cadastros ou movimentos vinculados.';
      }
    }

    return 'Não foi possível excluir a empresa. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadCompanies(): void {
    this.listState.set('loading');
    const previouslySelected = this.selectedCompanyId();
    this.directory.list().subscribe({
      next: (companies) => {
        this.companies.set(companies);
        this.listState.set(companies.length === 0 ? 'empty' : 'ready');
        if (companies.length > 0) {
          const selected =
            companies.find((company) => company.companyId === previouslySelected) ??
            companies[0];
          this.selectCompany(selected.companyId);
        } else {
          this.selectedCompanyId.set(null);
          this.companyUsers.set(null);
          this.usersState.set('idle');
        }
      },
      error: (error: unknown) => {
        this.companies.set([]);
        this.listState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private loadUsers(companyId: string): void {
    this.usersState.set('loading');
    this.directory.getUsers(companyId).subscribe({
      next: (company) => {
        if (this.selectedCompanyId() !== companyId) {
          return;
        }
        this.companyUsers.set(company);
        this.usersState.set('ready');
      },
      error: (error: unknown) => {
        if (this.selectedCompanyId() !== companyId) {
          return;
        }
        this.companyUsers.set(null);
        this.usersState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
