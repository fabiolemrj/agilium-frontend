import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanySummary, CompanyUsers } from './company-directory.models';
import { CompanyDirectoryService } from './company-directory.service';

type ListState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type UsersState = 'idle' | 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'app-companies-page',
  imports: [RouterLink],
  templateUrl: './companies-page.component.html',
  styleUrl: './companies-page.component.scss',
})
export class CompaniesPageComponent implements OnInit {
  private readonly directory = inject(CompanyDirectoryService);

  protected readonly companies = signal<CompanySummary[]>([]);
  protected readonly listState = signal<ListState>('loading');
  protected readonly selectedCompanyId = signal<string | null>(null);
  protected readonly companyUsers = signal<CompanyUsers | null>(null);
  protected readonly usersState = signal<UsersState>('idle');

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

  private loadCompanies(): void {
    this.listState.set('loading');
    this.directory.list().subscribe({
      next: (companies) => {
        this.companies.set(companies);
        this.listState.set(companies.length === 0 ? 'empty' : 'ready');
        if (companies.length > 0) {
          this.selectCompany(companies[0].companyId);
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
