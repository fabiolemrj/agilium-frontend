import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';

export type OperationDialogKind =
  | 'open-cash'
  | 'close-turn'
  | 'close-cash'
  | 'withdrawal'
  | 'supply';

export interface OperationDialogResult {
  kind: OperationDialogKind;
  machineName?: string;
  observations?: string;
  amount?: number;
  description?: string;
  finalWithdrawalAmount?: number;
  finalWithdrawalDescription?: string;
}

const maximumMachineNameLength = 100;
const maximumObservationsLength = 255;
const maximumDescriptionLength = 255;
const maximumFinalWithdrawalDescriptionLength = 50;
const maximumAmount = 9_999_999_999.99;

@Component({
  selector: 'app-operation-dialog',
  templateUrl: './operation-dialog.component.html',
  styleUrl: './operation-dialog.component.scss',
})
export class OperationDialogComponent {
  readonly kind = input.required<OperationDialogKind>();
  readonly machineName = input('');

  readonly confirmed = output<OperationDialogResult>();
  readonly cancelled = output<void>();

  protected readonly title = computed(() => {
    switch (this.kind()) {
      case 'open-cash':
        return 'Abrir caixa';
      case 'close-turn':
        return 'Fechar turno';
      case 'close-cash':
        return 'Fechar caixa';
      case 'withdrawal':
        return 'Sangria';
      default:
        return 'Suprimento';
    }
  });

  protected readonly machine = linkedSignal(() => this.machineName());
  protected readonly observations = signal('');
  protected readonly amount = signal('');
  protected readonly description = signal('');
  protected readonly finalWithdrawalAmount = signal('');
  protected readonly finalWithdrawalDescription = signal('');
  protected readonly validationError = signal<string | null>(null);

  protected readonly maximumMachineNameLength = maximumMachineNameLength;
  protected readonly maximumObservationsLength = maximumObservationsLength;
  protected readonly maximumDescriptionLength = maximumDescriptionLength;
  protected readonly maximumFinalWithdrawalDescriptionLength =
    maximumFinalWithdrawalDescriptionLength;

  protected updateMachine(event: Event): void {
    this.machine.set(readValue(event));
  }

  protected updateObservations(event: Event): void {
    this.observations.set(readValue(event));
  }

  protected updateAmount(event: Event): void {
    this.amount.set(readValue(event));
  }

  protected updateDescription(event: Event): void {
    this.description.set(readValue(event));
  }

  protected updateFinalWithdrawalAmount(event: Event): void {
    this.finalWithdrawalAmount.set(readValue(event));
  }

  protected updateFinalWithdrawalDescription(event: Event): void {
    this.finalWithdrawalDescription.set(readValue(event));
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const kind = this.kind();
    const machineName = this.machine().trim();
    const result = this.buildResult(kind, machineName);
    if (result !== null) {
      this.confirmed.emit(result);
    }
  }

  private buildResult(kind: OperationDialogKind, machineName: string): OperationDialogResult | null {
    if (machineName.length > maximumMachineNameLength) {
      this.validationError.set(
        `O nome da máquina deve ter no máximo ${maximumMachineNameLength} caracteres.`,
      );
      return null;
    }

    switch (kind) {
      case 'open-cash': {
        if (machineName.length === 0) {
          this.validationError.set('Informe o nome da máquina para abrir o caixa.');
          return null;
        }

        return { kind, machineName };
      }

      case 'close-turn': {
        const observations = this.observations().trim();
        if (observations.length > maximumObservationsLength) {
          this.validationError.set(
            `As observações devem ter no máximo ${maximumObservationsLength} caracteres.`,
          );
          return null;
        }

        return { kind, observations: observations.length === 0 ? undefined : observations };
      }

      case 'close-cash': {
        const withdrawalText = this.finalWithdrawalAmount().trim();
        const withdrawalAmount = withdrawalText.length === 0 ? 0 : parseDecimal(withdrawalText);
        if (withdrawalAmount === null || withdrawalAmount < 0) {
          this.validationError.set('Informe uma sangria final válida (zero ou maior).');
          return null;
        }

        if (withdrawalAmount > maximumAmount) {
          this.validationError.set('Valor da sangria final é muito grande.');
          return null;
        }

        const description = this.finalWithdrawalDescription().trim();
        if (withdrawalAmount > 0 && description.length === 0) {
          this.validationError.set('Informe a descrição da sangria final.');
          return null;
        }

        if (description.length > maximumFinalWithdrawalDescriptionLength) {
          this.validationError.set(
            `A descrição da sangria final deve ter no máximo ${maximumFinalWithdrawalDescriptionLength} caracteres.`,
          );
          return null;
        }

        return {
          kind,
          finalWithdrawalAmount: withdrawalAmount,
          finalWithdrawalDescription:
            withdrawalAmount > 0 ? description : description.length === 0 ? undefined : description,
          machineName: machineName.length === 0 ? undefined : machineName,
        };
      }

      default: {
        const amount = parseDecimal(this.amount().trim());
        if (amount === null || amount <= 0) {
          this.validationError.set('Informe um valor maior que zero.');
          return null;
        }

        if (amount > maximumAmount) {
          this.validationError.set('Valor é muito grande.');
          return null;
        }

        const description = this.description().trim();
        if (description.length === 0) {
          this.validationError.set('Informe a descrição do movimento.');
          return null;
        }

        if (description.length > maximumDescriptionLength) {
          this.validationError.set(
            `A descrição deve ter no máximo ${maximumDescriptionLength} caracteres.`,
          );
          return null;
        }

        return {
          kind,
          amount,
          description,
          machineName: machineName.length === 0 ? undefined : machineName,
        };
      }
    }
  }
}

function readValue(event: Event): string {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.value;
  }
  return '';
}

function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, '');
  if (trimmed.length === 0) {
    return null;
  }

  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}
