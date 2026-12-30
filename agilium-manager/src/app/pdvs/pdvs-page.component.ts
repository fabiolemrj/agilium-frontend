import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { PdvFormDialogComponent } from './pdv-form-dialog.component';
import { PdvListItem, pdvStatusLabel } from './pdv-directory.models';
import { PdvDirectoryService } from './pdv-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

const CREATE_PDV_TAG = 'TAG:2121';
const UPDATE_PDV_TAG = 'TAG:2124';
const DELETE_PDV_TAG = 'TAG:2122';
const DETACH_MACHINE_TAG = 'TAG:2126';

@Component({
  selector: 'app-pdvs-page',
  imports: [RouterLink, PdvFormDialogComponent],
  templateUrl: './pdvs-page.component.html',
  styleUrl: '../shared/directory-page.scss',
})
export class PdvsPageComponent implements OnInit {
  private readonly directory = inject(PdvDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly pdvs = signal<PdvListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ pdvId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly detachingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_PDV_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_PDV_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_PDV_TAG));
  protected readonly canDetach = computed(() => this.hasTag(DETACH_MACHINE_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canDelete() || this.canDetach(),
  );

  protected readonly statusLabel = pdvStatusLabel;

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
    this.formTarget.set({ pdvId: null });
  }

  protected openEdit(pdv: PdvListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ pdvId: pdv.pdvId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onPdvSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'PDV incluído com sucesso.' : 'PDV atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected hasMachine(pdv: PdvListItem): boolean {
    return (pdv.machineName ?? '').trim().length > 0;
  }

  protected deletePdv(pdv: PdvListItem): void {
    if (!window.confirm(`Deseja excluir o PDV ${pdv.code} — ${pdv.name}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(pdv.pdvId);
    this.directory.delete(pdv.pdvId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('PDV excluído com sucesso.');
        const targetPage =
          this.pdvs().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  protected detachMachine(pdv: PdvListItem): void {
    if (!window.confirm('Confirma a desassociação da máquina do PDV selecionado?')) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.detachingId.set(pdv.pdvId);
    this.directory.detachMachine(pdv.pdvId).subscribe({
      next: () => {
        this.detachingId.set(null);
        this.actionMessage.set('Máquina desassociada com sucesso.');
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.detachingId.set(null);
        this.actionError.set(this.detachErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir PDVs.';
      }

      if (error.status === 404) {
        return 'PDV não encontrado.';
      }

      if (error.status === 409 && code === 'PDV_IN_USE') {
        return 'Não é possível excluir: o PDV está vinculado a caixas ou pedidos.';
      }
    }

    return 'Não foi possível excluir o PDV. Tente novamente.';
  }

  private detachErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para desassociar máquinas de PDV.';
      }

      if (error.status === 404) {
        return 'PDV não encontrado.';
      }

      if (error.status === 409 && code === 'PDV_MACHINE_NOT_ASSOCIATED') {
        return 'O PDV selecionado já está desassociado.';
      }
    }

    return 'Não foi possível desassociar a máquina do PDV. Tente novamente.';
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
          this.pdvs.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.pdvs.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
