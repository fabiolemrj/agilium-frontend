import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { buildPermissionRows } from './permission-tree';
import { ProfileFormDialogComponent, ProfileFormMode } from './profile-form-dialog.component';
import { PermissionArea, ProfilePermissions, ProfileSummary } from './profile-directory.models';
import { ProfileDirectoryService } from './profile-directory.service';

type ListState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type PermissionState = 'idle' | 'loading' | 'ready' | 'forbidden' | 'error';

const CREATE_PROFILE_TAG = 'TAG:1005';
const DELETE_PROFILE_TAG = 'TAG:1006';
const RENAME_PROFILE_TAG = 'TAG:1007';
const PERMISSIONS_TAG = 'TAG:1008';

function isAdministratorDescription(description: string): boolean {
  return description.trim().toUpperCase() === 'ADMINISTRADOR';
}

function selectedAreaIds(areas: readonly PermissionArea[]): string[] {
  return areas
    .filter((area) => area.selected)
    .map((area) => area.areaId)
    .sort();
}

@Component({
  selector: 'app-profiles-page',
  imports: [RouterLink, ProfileFormDialogComponent],
  templateUrl: './profiles-page.component.html',
  styleUrl: './profiles-page.component.scss',
})
export class ProfilesPageComponent implements OnInit {
  private readonly directory = inject(ProfileDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly profiles = signal<ProfileSummary[]>([]);
  protected readonly listState = signal<ListState>('loading');
  protected readonly selectedProfileId = signal<string | null>(null);
  protected readonly permissions = signal<ProfilePermissions | null>(null);
  protected readonly permissionState = signal<PermissionState>('idle');
  protected readonly serverAreas = signal<PermissionArea[]>([]);
  protected readonly editableAreas = signal<PermissionArea[]>([]);
  protected readonly permissionRows = computed(() =>
    buildPermissionRows(this.editableAreas()),
  );
  protected readonly selectedCount = computed(
    () => this.permissionRows().filter((row) => row.selected).length,
  );
  protected readonly formDialog = signal<{
    mode: ProfileFormMode;
    profileId: string | null;
    initialDescription: string;
  } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly savingPermissions = signal(false);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_PROFILE_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_PROFILE_TAG));
  protected readonly canRename = computed(() => this.hasTag(RENAME_PROFILE_TAG));
  protected readonly canEditPermissions = computed(() => this.hasTag(PERMISSIONS_TAG));
  protected readonly canManage = computed(
    () => this.canCreate() || this.canDelete() || this.canRename() || this.canEditPermissions(),
  );
  protected readonly selectedProfile = computed(
    () => this.profiles().find((profile) => profile.profileId === this.selectedProfileId()) ?? null,
  );
  protected readonly protectedSelected = computed(() => {
    const profile = this.selectedProfile();
    return this.selectedProfileId() === '1'
      || (profile !== null && isAdministratorDescription(profile.description));
  });
  protected readonly canTogglePermissions = computed(
    () => this.canEditPermissions() && !this.protectedSelected(),
  );
  protected readonly permissionsDirty = computed(() => {
    const current = selectedAreaIds(this.editableAreas());
    const original = selectedAreaIds(this.serverAreas());
    return current.length !== original.length
      || current.some((areaId, index) => areaId !== original[index]);
  });

  ngOnInit(): void {
    this.loadProfiles();
  }

  protected selectProfile(profileId: string): void {
    this.selectedProfileId.set(profileId);
    this.loadPermissions(profileId);
  }

  protected retryList(): void {
    this.loadProfiles();
  }

  protected retryPermissions(): void {
    const profileId = this.selectedProfileId();
    if (profileId) {
      this.loadPermissions(profileId);
    }
  }

  protected toggleArea(areaId: string): void {
    if (!this.canTogglePermissions()) {
      return;
    }

    this.editableAreas.update((areas) =>
      areas.map((area) =>
        area.areaId === areaId ? { ...area, selected: !area.selected } : area,
      ),
    );
    this.actionError.set(null);
    this.actionMessage.set(null);
  }

  protected markAllAreas(): void {
    if (!this.canTogglePermissions()) {
      return;
    }

    this.editableAreas.update((areas) => areas.map((area) => ({ ...area, selected: true })));
  }

  protected clearAllAreas(): void {
    if (!this.canTogglePermissions()) {
      return;
    }

    this.editableAreas.update((areas) => areas.map((area) => ({ ...area, selected: false })));
  }

  protected savePermissions(): void {
    const profileId = this.selectedProfileId();
    if (!profileId || !this.canTogglePermissions() || this.savingPermissions()) {
      return;
    }

    if (!this.permissionsDirty()) {
      this.actionMessage.set('Nenhuma alteração nas permissões.');
      return;
    }

    const count = this.selectedCount();
    const name = this.selectedProfile()?.description ?? '';
    const question = `Confirmar gravação de ${count} ${count === 1 ? 'área' : 'áreas'} para o perfil ${name}?`;
    if (!window.confirm(question)) {
      return;
    }

    const areaIds = selectedAreaIds(this.editableAreas());
    this.savingPermissions.set(true);
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.directory.replacePermissions(profileId, areaIds).subscribe({
      next: (result) => {
        this.savingPermissions.set(false);
        const total = result.selectedCount;
        this.actionMessage.set(
          `Permissões atualizadas (${total} ${total === 1 ? 'área' : 'áreas'}).`,
        );
        this.loadPermissions(profileId);
      },
      error: (error: unknown) => {
        this.savingPermissions.set(false);
        this.actionError.set(this.profileErrorMessage(error, 'salvar as permissões'));
      },
    });
  }

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formDialog.set({ mode: 'create', profileId: null, initialDescription: '' });
  }

  protected openRename(): void {
    const profile = this.selectedProfile();
    if (!profile || this.protectedSelected()) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formDialog.set({
      mode: 'rename',
      profileId: profile.profileId,
      initialDescription: profile.description,
    });
  }

  protected closeDialog(): void {
    this.formDialog.set(null);
  }

  protected onProfileSaved(event: {
    mode: ProfileFormMode;
    id?: string;
    description: string;
  }): void {
    this.formDialog.set(null);
    this.actionError.set(null);
    this.actionMessage.set(
      event.mode === 'create' ? 'Perfil criado com sucesso.' : 'Perfil atualizado com sucesso.',
    );
    this.loadProfiles(
      event.mode === 'create' ? event.id : this.selectedProfileId() ?? undefined,
    );
  }

  protected removeProfile(): void {
    const profile = this.selectedProfile();
    if (!profile || this.protectedSelected()) {
      return;
    }

    if (!window.confirm(`Deseja excluir o perfil ${profile.description}?`)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.directory.remove(profile.profileId).subscribe({
      next: () => {
        this.actionMessage.set('Perfil excluído com sucesso.');
        this.loadProfiles();
      },
      error: (error: unknown) => {
        this.actionError.set(this.profileErrorMessage(error, 'excluir o perfil'));
      },
    });
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private profileErrorMessage(error: unknown, action: string): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 409) {
        if (code === 'PROFILE_PROTECTED') {
          return 'O perfil Administrador não pode ser alterado nem excluído.';
        }
        if (code === 'PROFILE_IN_USE') {
          return 'O perfil possui usuários associados e não pode ser excluído.';
        }
        if (code === 'PROFILE_DESCRIPTION_ALREADY_EXISTS') {
          return 'Já existe um perfil com este nome.';
        }
      }
      if (error.status === 403) {
        return 'Sem permissão para esta operação.';
      }
      if (error.status === 400) {
        return 'Verifique os dados informados.';
      }
      if (error.status === 404) {
        return 'Perfil não encontrado.';
      }
    }

    return `Não foi possível ${action}. Tente novamente.`;
  }

  private loadProfiles(preferredProfileId?: string): void {
    this.listState.set('loading');
    this.directory.list().subscribe({
      next: (profiles) => {
        this.profiles.set(profiles);
        this.listState.set(profiles.length === 0 ? 'empty' : 'ready');
        if (profiles.length > 0) {
          const preferred = preferredProfileId
            && profiles.some((profile) => profile.profileId === preferredProfileId)
            ? preferredProfileId
            : profiles[0].profileId;
          this.selectProfile(preferred);
        } else {
          this.selectedProfileId.set(null);
          this.permissions.set(null);
          this.serverAreas.set([]);
          this.editableAreas.set([]);
          this.permissionState.set('idle');
        }
      },
      error: (error: unknown) => {
        this.profiles.set([]);
        this.listState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private loadPermissions(profileId: string): void {
    this.permissionState.set('loading');
    this.directory.getPermissions(profileId).subscribe({
      next: (permissions) => {
        if (this.selectedProfileId() !== profileId) {
          return;
        }
        this.permissions.set(permissions);
        this.serverAreas.set(permissions.areas.map((area) => ({ ...area })));
        this.editableAreas.set(permissions.areas.map((area) => ({ ...area })));
        this.permissionState.set('ready');
      },
      error: (error: unknown) => {
        if (this.selectedProfileId() !== profileId) {
          return;
        }
        this.permissions.set(null);
        this.serverAreas.set([]);
        this.editableAreas.set([]);
        this.permissionState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
