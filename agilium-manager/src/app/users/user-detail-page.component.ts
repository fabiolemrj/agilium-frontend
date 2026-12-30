import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ProfileSummary } from '../profiles/profile-directory.models';
import { ProfileDirectoryService } from '../profiles/profile-directory.service';
import { UserEditDialogComponent } from './user-edit-dialog.component';
import {
  CompanyAccessEntry,
  UserCompanyAccess,
  UserDirectoryEntry,
} from './user-directory.models';
import { UserDirectoryService } from './user-directory.service';

type DetailState = 'loading' | 'ready' | 'not-found' | 'forbidden' | 'error';
type CompanyState = 'loading' | 'ready' | 'forbidden' | 'error';

const UPDATE_USER_TAG = 'TAG:1004';
const SET_USER_ACTIVE_TAG = 'TAG:1003';
const AUTHORIZE_COMPANIES_TAG = 'TAG:2043';

function authorizedCompanyIds(companies: readonly CompanyAccessEntry[]): string[] {
  return companies
    .filter((company) => company.authorized)
    .map((company) => company.companyId)
    .sort();
}

@Component({
  selector: 'app-user-detail-page',
  imports: [RouterLink, UserEditDialogComponent],
  templateUrl: './user-detail-page.component.html',
  styleUrl: './user-detail-page.component.scss',
})
export class UserDetailPageComponent implements OnInit {
  private readonly directory = inject(UserDirectoryService);
  private readonly profilesDirectory = inject(ProfileDirectoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);

  protected readonly userId = signal('');
  protected readonly user = signal<UserDirectoryEntry | null>(null);
  protected readonly detailState = signal<DetailState>('loading');
  protected readonly access = signal<UserCompanyAccess | null>(null);
  protected readonly companyState = signal<CompanyState>('loading');
  private readonly serverCompanies = signal<CompanyAccessEntry[]>([]);
  protected readonly editableCompanies = signal<CompanyAccessEntry[]>([]);
  protected readonly companies = computed(() => this.editableCompanies());
  protected readonly authorizedCount = computed(
    () => this.companies().filter((company) => company.authorized).length,
  );
  protected readonly profiles = signal<ProfileSummary[]>([]);
  protected readonly editing = signal(false);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly activeBusy = signal(false);
  protected readonly savingCompanies = signal(false);
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_USER_TAG));
  protected readonly canSetActive = computed(() => this.hasTag(SET_USER_ACTIVE_TAG));
  protected readonly canAuthorizeCompanies = computed(() =>
    this.hasTag(AUTHORIZE_COMPANIES_TAG),
  );
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canSetActive() || this.canAuthorizeCompanies(),
  );
  protected readonly administratorLogin = computed(
    () => (this.user()?.userName ?? '').trim().toUpperCase() === 'ADMIN',
  );
  protected readonly canToggleCompanies = computed(
    () => this.canAuthorizeCompanies() && !this.administratorLogin(),
  );
  protected readonly companiesDirty = computed(() => {
    const current = authorizedCompanyIds(this.editableCompanies());
    const original = authorizedCompanyIds(this.serverCompanies());
    return current.length !== original.length
      || current.some((companyId, index) => companyId !== original[index]);
  });

  ngOnInit(): void {
    const userId = this.route.snapshot.paramMap.get('userId') ?? '';
    this.userId.set(userId);
    this.loadDetail(userId);
    this.loadCompanies(userId);
  }

  protected retryDetail(): void {
    this.loadDetail(this.userId());
  }

  protected retryCompanies(): void {
    this.loadCompanies(this.userId());
  }

  protected openEdit(): void {
    if (!this.user()) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.editing.set(true);
    this.profilesDirectory.list().subscribe({
      next: (profiles) => this.profiles.set(profiles),
      error: () => this.profiles.set([]),
    });
  }

  protected closeEdit(): void {
    this.editing.set(false);
  }

  protected onUserSaved(): void {
    this.editing.set(false);
    this.actionMessage.set('Usuário atualizado com sucesso.');
    this.loadDetail(this.userId());
  }

  protected toggleActive(): void {
    const entry = this.user();
    if (!entry) {
      return;
    }

    const activating = !entry.active;
    const question = activating
      ? 'Deseja reativar o usuário selecionado?'
      : 'Deseja desativar o usuário selecionado?';
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.activeBusy.set(true);
    this.directory.setActive(entry.userId, activating).subscribe({
      next: () => {
        this.activeBusy.set(false);
        this.actionMessage.set(
          activating ? 'Usuário reativado com sucesso.' : 'Usuário desativado com sucesso.',
        );
        this.loadDetail(this.userId());
      },
      error: (error: unknown) => {
        this.activeBusy.set(false);
        this.actionError.set(this.activeErrorMessage(error, activating));
      },
    });
  }

  private activeErrorMessage(error: unknown, activating: boolean): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para alterar a situação do usuário.';
      }
      if (error.status === 404) {
        return 'Usuário não encontrado.';
      }
    }

    return activating
      ? 'Não foi possível reativar o usuário. Tente novamente.'
      : 'Não foi possível desativar o usuário. Tente novamente.';
  }

  protected toggleCompany(companyId: string): void {
    if (!this.canToggleCompanies()) {
      return;
    }

    this.editableCompanies.update((companies) =>
      companies.map((company) =>
        company.companyId === companyId
          ? { ...company, authorized: !company.authorized }
          : company,
      ),
    );
    this.actionMessage.set(null);
    this.actionError.set(null);
  }

  protected saveCompanies(): void {
    const entry = this.user();
    if (!entry || !this.canToggleCompanies() || this.savingCompanies()) {
      return;
    }

    if (!this.companiesDirty()) {
      this.actionMessage.set('Nenhuma alteração nas empresas.');
      return;
    }

    const count = this.authorizedCount();
    const question = `Confirmar autorização de ${count} ${count === 1 ? 'empresa' : 'empresas'} para o usuário selecionado?`;
    if (!window.confirm(question)) {
      return;
    }

    const companyIds = authorizedCompanyIds(this.editableCompanies());
    this.savingCompanies.set(true);
    this.actionMessage.set(null);
    this.actionError.set(null);
    this.directory.replaceCompanies(entry.userId, companyIds).subscribe({
      next: (result) => {
        this.savingCompanies.set(false);
        const total = result.authorizedCount;
        this.actionMessage.set(
          `Empresas autorizadas atualizadas (${total} ${total === 1 ? 'empresa' : 'empresas'}).`,
        );
        this.loadCompanies(this.userId());
      },
      error: (error: unknown) => {
        this.savingCompanies.set(false);
        this.actionError.set(this.companyErrorMessage(error));
      },
    });
  }

  private companyErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para autorizar empresas.';
      }
      if (error.status === 404) {
        return 'Usuário não encontrado.';
      }
      if (error.status === 400) {
        return 'Há empresas inválidas na seleção. Tente novamente.';
      }
    }

    return 'Não foi possível salvar as empresas. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadDetail(userId: string): void {
    this.detailState.set('loading');
    this.directory.getById(userId).subscribe({
      next: (entry) => {
        this.user.set(entry);
        this.detailState.set('ready');
      },
      error: (error: unknown) => {
        this.user.set(null);
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.detailState.set('not-found');
        } else if (error instanceof HttpErrorResponse && error.status === 403) {
          this.detailState.set('forbidden');
        } else {
          this.detailState.set('error');
        }
      },
    });
  }

  private loadCompanies(userId: string): void {
    this.companyState.set('loading');
    this.directory.getCompanies(userId).subscribe({
      next: (access) => {
        this.access.set(access);
        const snapshot = access.companies.map((company) => ({ ...company }));
        this.serverCompanies.set(snapshot);
        this.editableCompanies.set(access.companies.map((company) => ({ ...company })));
        this.companyState.set('ready');
      },
      error: (error: unknown) => {
        this.access.set(null);
        this.serverCompanies.set([]);
        this.editableCompanies.set([]);
        this.companyState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
