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
import { VoucherCoupon, voucherTypeLabel } from './voucher.models';
import { VoucherService } from './voucher.service';

@Component({
  selector: 'app-voucher-coupon-dialog',
  templateUrl: './voucher-coupon-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './voucher-coupon-dialog.component.scss'],
})
export class VoucherCouponDialogComponent implements OnInit {
  private readonly service = inject(VoucherService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly voucherId = input.required<string>();
  readonly voucherLabel = input<string>('');
  readonly closed = output<void>();

  protected readonly coupon = signal<VoucherCoupon | null>(null);
  protected readonly loading = signal(true);
  protected readonly printError = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly typeLabel = voucherTypeLabel;

  ngOnInit(): void {
    this.service.getCoupon(this.voucherId()).subscribe({
      next: (coupon) => {
        this.loading.set(false);
        this.coupon.set(coupon);
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(this.loadErrorMessage(error));
      },
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.close();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  protected close(): void {
    this.closed.emit();
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }

    const pad = (part: number) => String(part).padStart(2, '0');
    return (
      `${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()} ` +
      `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`
    );
  }

  protected formatCurrency(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  protected printCoupon(): void {
    const coupon = this.coupon();
    if (coupon === null) {
      return;
    }

    this.printError.set(null);
    const printWindow = window.open('', '_blank', 'width=380,height=600');
    if (printWindow === null) {
      this.printError.set(
        'Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups.',
      );
      return;
    }

    const clientLines =
      coupon.clientName && coupon.clientName.trim().length > 0
        ? `<div class="line"><span>Cliente:</span> ${escapeHtml(coupon.clientName)}</div>` +
          (coupon.clientDocument && coupon.clientDocument.trim().length > 0
            ? `<div class="line"><span>CPF/CNPJ:</span> ${escapeHtml(coupon.clientDocument)}</div>`
            : '')
        : '';

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Cupom de Vale ${escapeHtml(coupon.code)}</title>
<style>
  body { font-family: 'Courier New', monospace; font-size: 12px; margin: 12px; }
  h1 { font-size: 14px; text-align: center; margin: 0 0 6px; }
  .center { text-align: center; }
  .line { margin: 2px 0; }
  .line span { font-weight: bold; }
  .separator { border-top: 1px dashed #000; margin: 8px 0; }
  .value { font-size: 16px; font-weight: bold; text-align: center; margin: 8px 0; }
  .barcode { font-size: 15px; letter-spacing: 2px; text-align: center; margin-top: 6px; }
</style>
</head>
<body>
  <div class="center">
    <h1>${escapeHtml(coupon.companyName ?? '')}</h1>
    ${coupon.companyDocument ? `<div>CNPJ: ${escapeHtml(coupon.companyDocument)}</div>` : ''}
  </div>
  <div class="separator"></div>
  <div class="center"><strong>CUPOM DE VALE</strong></div>
  <div class="separator"></div>
  <div class="line"><span>Tipo:</span> ${escapeHtml(voucherTypeLabel(coupon.type))}</div>
  <div class="line"><span>Código:</span> ${escapeHtml(coupon.code)}</div>
  <div class="line"><span>Data:</span> ${escapeHtml(this.formatDateTime(coupon.occurredAt))}</div>
  ${clientLines}
  <div class="value">${escapeHtml(this.formatCurrency(coupon.value))}</div>
  <div class="separator"></div>
  <div class="barcode">${escapeHtml(coupon.barcode ?? '')}</div>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  private loadErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para imprimir cupons de vale.';
      }

      if (error.status === 404) {
        return 'Vale não encontrado.';
      }

      if (error.status === 409 && code === 'VOUCHER_NOT_ACTIVE') {
        return 'Somente vales abertos podem ser impressos.';
      }
    }

    return 'Não foi possível carregar o cupom do vale. Tente novamente.';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
