import { Component, input, output, signal } from '@angular/core';
import {
  MAXIMUM_CANCEL_REASON_LENGTH,
  MINIMUM_CANCEL_REASON_LENGTH,
} from './sale.models';

@Component({
  selector: 'app-cancel-sale-dialog',
  templateUrl: './cancel-sale-dialog.component.html',
  styleUrl: './cancel-sale-dialog.component.scss',
})
export class CancelSaleDialogComponent {
  readonly saleNumber = input.required<number>();
  readonly submitting = input(false);
  readonly serverError = input<string | null>(null);

  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  protected readonly reason = signal('');
  protected readonly error = signal<string | null>(null);

  protected readonly minimumLength = MINIMUM_CANCEL_REASON_LENGTH;
  protected readonly maximumLength = MAXIMUM_CANCEL_REASON_LENGTH;

  protected updateReason(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) {
      this.reason.set(target.value);
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const reason = this.reason().trim();
    if (reason.length < MINIMUM_CANCEL_REASON_LENGTH) {
      this.error.set(
        `A justificativa é obrigatória e deve ter pelo menos ${MINIMUM_CANCEL_REASON_LENGTH} caracteres.`,
      );
      return;
    }

    if (reason.length > MAXIMUM_CANCEL_REASON_LENGTH) {
      this.error.set(
        `A justificativa deve ter no máximo ${MAXIMUM_CANCEL_REASON_LENGTH} caracteres.`,
      );
      return;
    }

    this.error.set(null);
    this.confirmed.emit(reason);
  }
}
