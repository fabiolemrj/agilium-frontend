import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { SALE_CANCEL_TAG, SALE_TAG } from '../sale/sale.models';
import { SETTINGS_TAG } from '../settings/settings.models';
import { addShortcutListener, normalizeShortcut } from '../shared/shortcuts';
import {
  CashMovementPayload,
  CLOSE_CASH_TAG,
  CLOSE_TURN_TAG,
  MACHINE_NAME_STORAGE_KEY,
  OPEN_CASH_TAG,
  OPEN_TURN_TAG,
  OPERATOR_STATUS_TAGS,
  OperatorStatus,
  SUPPLY_TAG,
  WITHDRAWAL_TAG,
} from './operator.models';
import { OperatorService } from './operator.service';
import {
  OperationDialogComponent,
  OperationDialogKind,
  OperationDialogResult,
} from './operation-dialog.component';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'app-operations-page',
  imports: [RouterLink, OperationDialogComponent],
  templateUrl: './operations-page.component.html',
  styleUrl: './operations-page.component.scss',
})
export class OperationsPageComponent implements OnInit, OnDestroy {
  private readonly service = inject(OperatorService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private removeShortcutListener: (() => void) | null = null;

  protected readonly state = signal<PageState>('loading');
  protected readonly status = signal<OperatorStatus | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly dialog = signal<OperationDialogKind | null>(null);
  protected readonly submitting = signal(false);
  protected readonly machineName = signal(readStoredMachineName());

  protected readonly canViewStatus = computed(() =>
    this.hasAnyPermission(OPERATOR_STATUS_TAGS),
  );
  protected readonly canOpenTurn = computed(() => this.hasPermission(OPEN_TURN_TAG));
  protected readonly canCloseTurn = computed(() => this.hasPermission(CLOSE_TURN_TAG));
  protected readonly canOpenCash = computed(() => this.hasPermission(OPEN_CASH_TAG));
  protected readonly canCloseCash = computed(() => this.hasPermission(CLOSE_CASH_TAG));
  protected readonly canWithdraw = computed(() => this.hasPermission(WITHDRAWAL_TAG));
  protected readonly canSupply = computed(() => this.hasPermission(SUPPLY_TAG));
  protected readonly canSell = computed(() => this.hasPermission(SALE_TAG));
  protected readonly canLookupSale = computed(
    () => this.hasPermission(SALE_TAG) || this.hasPermission(SALE_CANCEL_TAG),
  );
  protected readonly canViewSettings = computed(() => this.hasPermission(SETTINGS_TAG));
  protected readonly cashOpen = computed(() => (this.status()?.cash ?? null) !== null);

  ngOnInit(): void {
    if (!this.canViewStatus()) {
      this.state.set('forbidden');
      return;
    }

    this.removeShortcutListener = addShortcutListener((event) => this.handleShortcut(event));
    this.loadStatus();
  }

  ngOnDestroy(): void {
    this.removeShortcutListener?.();
    this.removeShortcutListener = null;
  }

  protected handleShortcut(event: KeyboardEvent): void {
    if (this.dialog() !== null || event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }

    if (normalizeShortcut(event) !== 'F10') {
      return;
    }

    event.preventDefault();
    if (!this.canLookupSale()) {
      this.actionError.set('Sem permissão para abrir a venda.');
      return;
    }

    void this.router.navigateByUrl('/sale');
  }

  protected refresh(): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
    this.loadStatus();
  }

  protected openDialog(kind: OperationDialogKind): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
    this.dialog.set(kind);
  }

  protected closeDialog(): void {
    this.dialog.set(null);
  }

  protected confirmDialog(result: OperationDialogResult): void {
    this.dialog.set(null);
    this.actionMessage.set(null);
    this.actionError.set(null);

    if (result.machineName) {
      this.rememberMachineName(result.machineName);
    }

    switch (result.kind) {
      case 'open-cash':
        this.submitting.set(true);
        this.service.openCash(result.machineName ?? '').subscribe({
          next: (response) => {
            this.submitting.set(false);
            this.actionMessage.set(
              `Caixa nº ${response.number} aberto com saldo inicial de ${this.formatMoney(response.openingAmount)}.`,
            );
            this.loadStatus();
          },
          error: (error: unknown) => {
            this.submitting.set(false);
            this.actionError.set(this.describeError(error));
          },
        });
        return;

      case 'close-turn':
        this.submitting.set(true);
        this.service.closeTurn(result.observations).subscribe({
          next: (response) => {
            this.submitting.set(false);
            this.actionMessage.set(`Turno nº ${response.number} fechado com sucesso.`);
            this.loadStatus();
          },
          error: (error: unknown) => {
            this.submitting.set(false);
            this.actionError.set(this.describeError(error));
          },
        });
        return;

      case 'close-cash':
        this.submitting.set(true);
        this.service
          .closeCash({
            finalWithdrawalAmount: result.finalWithdrawalAmount,
            finalWithdrawalDescription: result.finalWithdrawalDescription,
            machineName: result.machineName,
          })
          .subscribe({
            next: (response) => {
              this.submitting.set(false);
              this.actionMessage.set(
                `Caixa fechado. Saldo final: ${this.formatMoney(response.closingAmount)}.`,
              );
              this.loadStatus();
            },
            error: (error: unknown) => {
              this.submitting.set(false);
              this.actionError.set(this.describeError(error));
            },
          });
        return;

      default: {
        const payload: CashMovementPayload = {
          amount: result.amount ?? 0,
          description: result.description ?? '',
          machineName: result.machineName,
        };
        const isWithdrawal = result.kind === 'withdrawal';
        const request = isWithdrawal
          ? this.service.withdraw(payload)
          : this.service.supply(payload);
        this.submitting.set(true);
        request.subscribe({
          next: (response) => {
            this.submitting.set(false);
            this.actionMessage.set(
              `${isWithdrawal ? 'Sangria' : 'Suprimento'} de ${this.formatMoney(response.amount)} registrada.`,
            );
            this.loadStatus();
          },
          error: (error: unknown) => {
            this.submitting.set(false);
            this.actionError.set(this.describeError(error));
          },
        });
      }
    }
  }

  protected openTurn(): void {
    if (this.submitting()) {
      return;
    }

    this.actionMessage.set(null);
    this.actionError.set(null);
    this.submitting.set(true);
    this.service.openTurn().subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.actionMessage.set(`Turno nº ${response.number} aberto com sucesso.`);
        this.loadStatus();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.actionError.set(this.describeError(error));
      },
    });
  }

  protected formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  protected formatDateTime(value: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
    if (match === null) {
      return value;
    }

    return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}:${match[6] ?? '00'}`;
  }

  protected formatDate(value: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (match === null) {
      return value;
    }

    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  private loadStatus(): void {
    this.state.set('loading');
    this.service.getStatus().subscribe({
      next: (status) => {
        this.status.set(status);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.status.set(null);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private hasAnyPermission(tags: readonly string[]): boolean {
    const permissions = this.auth.currentUser()?.permissions ?? [];
    return tags.some((tag) => permissions.includes(tag));
  }

  private hasPermission(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private rememberMachineName(name: string): void {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return;
    }

    this.machineName.set(trimmed);
    try {
      globalThis.localStorage?.setItem(MACHINE_NAME_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage failures; the name is only a convenience.
    }
  }

  private describeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível concluir a operação. Tente novamente.';
    }

    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV. Verifique se ela está disponível.';
    }

    const code = this.getErrorCode(error);
    const openMachine = this.getErrorText(error, 'openMachineName');
    switch (code) {
      case 'ACTOR_NOT_IDENTIFIED':
        return 'A sessão não possui empresa/usuário válidos.';
      case 'TURN_ALREADY_OPEN':
        return 'Já existe um turno aberto para a empresa.';
      case 'TURN_NOT_OPEN':
        return 'Nenhum turno aberto para esta operação.';
      case 'TURN_HAS_OPEN_CASH':
        return 'Feche o caixa aberto antes de fechar o turno.';
      case 'OPERATOR_NOT_LINKED_TO_EMPLOYEE':
        return 'O usuário não está vinculado a um funcionário.';
      case 'CASH_ALREADY_OPEN':
        return 'O operador já possui um caixa aberto.';
      case 'PDV_NOT_ASSOCIATED':
        return 'A máquina informada não está associada a um ponto de venda.';
      case 'CASH_NOT_OPEN':
        return 'Nenhum caixa aberto para esta operação.';
      case 'CASH_HAS_PENDING_ORDERS':
        return 'Existem pedidos pendentes no caixa.';
      case 'CASH_OPENED_ON_ANOTHER_MACHINE':
        return openMachine
          ? `O caixa foi aberto em outra máquina (${openMachine}).`
          : 'O caixa foi aberto em outra máquina.';
      case 'PDV_SHIFT_REFERENCE_MISSING':
        return 'Referência inválida no lançamento.';
      case 'PDV_SHIFT_CONFLICT':
        return 'Conflito ao gravar a operação. Tente novamente.';
      default:
        if (error.status === 400) {
          return 'Dados inválidos na operação. Revise as informações e tente novamente.';
        }
        if (error.status === 503) {
          return 'A API do PDV está temporariamente indisponível.';
        }
        return 'Não foi possível concluir a operação. Tente novamente.';
    }
  }

  private getErrorCode(error: HttpErrorResponse): string | null {
    return this.getErrorText(error, 'error');
  }

  private getErrorText(error: HttpErrorResponse, key: string): string | null {
    const body: unknown = error.error;
    if (
      typeof body === 'object' &&
      body !== null &&
      key in body &&
      typeof (body as Record<string, unknown>)[key] === 'string'
    ) {
      return (body as Record<string, unknown>)[key] as string;
    }
    return null;
  }
}

function readStoredMachineName(): string {
  try {
    return globalThis.localStorage?.getItem(MACHINE_NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
