import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { SALE_CANCEL_REASON_MAX, SALE_CANCEL_REASON_MIN } from './sale.models';
import { SaleService } from './sale.service';

@Component({
  selector: 'app-sale-cancel-dialog',
  templateUrl: './sale-cancel-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './sale-cancel-dialog.component.scss'],
})
export class SaleCancelDialogComponent implements OnInit {
  private readonly service = inject(SaleService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  ngOnInit(): void {
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  readonly saleId = input.required<string>();
  readonly saleLabel = input<string>('');
  readonly dismissed = output<void>();
  readonly cancelled = output<void>();

  protected readonly reason = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly reasonError = signal<string | null>(null);
  protected readonly minimumLength = SALE_CANCEL_REASON_MIN;
  protected readonly maximumLength = SALE_CANCEL_REASON_MAX;

  protected updateReason(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLTextAreaElement) {
      this.reason.set(input.value);
    }

    this.reasonError.set(null);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.saving()) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving()) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.dismissed.emit();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const reason = this.reason().trim();
    if (reason.length < SALE_CANCEL_REASON_MIN) {
      this.reasonError.set(
        `O preenchimento do campo de justificativa para cancelamento é obrigatório e deve possuir pelo menos ${SALE_CANCEL_REASON_MIN} caracteres.`,
      );
      this.formError.set('Corrija os campos destacados.');
      return;
    }

    if (reason.length > SALE_CANCEL_REASON_MAX) {
      this.reasonError.set(
        `A justificativa deve ter no máximo ${SALE_CANCEL_REASON_MAX} caracteres.`,
      );
      this.formError.set('Corrija os campos destacados.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    this.service.cancel(this.saleId(), reason).subscribe({
      next: () => {
        this.saving.set(false);
        this.cancelled.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applyServerError(error);
      },
    });
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
      if (error.status === 400) {
        if (body?.errors?.['reason']) {
          this.reasonError.set(
            `A justificativa deve possuir pelo menos ${SALE_CANCEL_REASON_MIN} caracteres.`,
          );
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 401) {
        this.formError.set('Sessão expirada. Entre novamente para cancelar a venda.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para cancelar vendas.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Venda não encontrada.');
        return;
      }

      if (error.status === 409) {
        switch (body?.error) {
          case 'SALE_NOT_ACTIVE':
            this.formError.set(
              'Não foi possível cancelar a venda, pois a venda não está ativa.',
            );
            return;
          case 'SALE_CASH_REGISTER_CLOSED':
            this.formError.set(
              'Não foi possível cancelar a venda, pois o caixa da venda não está aberto.',
            );
            return;
          case 'SALE_HAS_FISCAL_DOCUMENT':
            this.formError.set(
              'A venda possui documento fiscal emitido; o cancelamento fiscal (NFC-e) ainda não está disponível na nova plataforma.',
            );
            return;
          default:
            this.formError.set('Não foi possível cancelar a venda: conflito no registro.');
            return;
        }
      }

      if (error.status === 503) {
        this.formError.set('Serviço indisponível no momento. Tente novamente.');
        return;
      }
    }

    this.formError.set('Não foi possível cancelar a venda. Tente novamente.');
  }
}
