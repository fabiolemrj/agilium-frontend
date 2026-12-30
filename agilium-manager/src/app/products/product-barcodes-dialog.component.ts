import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { PRODUCT_BARCODE_MAX_LENGTH, ProductBarcode } from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

type DialogState = 'loading' | 'ready' | 'error' | 'forbidden';

@Component({
  selector: 'app-product-barcodes-dialog',
  templateUrl: './product-barcodes-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './product-assets-dialog.scss'],
})
export class ProductBarcodesDialogComponent implements OnInit {
  private readonly directory = inject(ProductDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly productId = input.required<string>();
  readonly productLabel = input<string>('');
  readonly canUpdate = input(false);
  readonly cancelled = output<void>();

  protected readonly state = signal<DialogState>('loading');
  protected readonly barcodes = signal<ProductBarcode[]>([]);
  protected readonly newCode = signal('');
  protected readonly formError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly removingId = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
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
    this.cancelled.emit();
  }

  protected retry(): void {
    this.load();
  }

  protected updateNewCode(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newCode.set(target.value);
    }
  }

  protected add(event: Event): void {
    event.preventDefault();
    const code = this.newCode().trim();
    if (code.length === 0) {
      this.formError.set('Informe o código de barras.');
      return;
    }

    if (code.length > PRODUCT_BARCODE_MAX_LENGTH) {
      this.formError.set(`O código de barras deve ter no máximo ${PRODUCT_BARCODE_MAX_LENGTH} caracteres.`);
      return;
    }

    this.formError.set(null);
    this.saving.set(true);
    this.directory.addBarcode(this.productId(), code).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.newCode.set('');
        this.barcodes.update((current) =>
          [...current, { id: created.id, code }].sort((left, right) =>
            left.code.localeCompare(right.code, 'en'),
          ),
        );
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.writeErrorMessage(error, 'adicionar'));
      },
    });
  }

  protected remove(barcode: ProductBarcode): void {
    if (!window.confirm('Deseja realmente excluir o código de barras selecionado?')) {
      return;
    }

    this.formError.set(null);
    this.removingId.set(barcode.id);
    this.directory.deleteBarcode(this.productId(), barcode.id).subscribe({
      next: () => {
        this.removingId.set(null);
        this.barcodes.update((current) => current.filter((item) => item.id !== barcode.id));
      },
      error: (error: unknown) => {
        this.removingId.set(null);
        this.formError.set(this.writeErrorMessage(error, 'excluir'));
      },
    });
  }

  private load(): void {
    this.state.set('loading');
    this.directory.getBarcodes(this.productId()).subscribe({
      next: (barcodes) => {
        this.barcodes.set(barcodes);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.barcodes.set([]);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private writeErrorMessage(error: unknown, action: 'adicionar' | 'excluir'): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 409 && code === 'BARCODE_IN_USE') {
        return 'O código de barras digitado já está cadastrado em um produto.';
      }

      if (error.status === 404 && code === 'BARCODE_NOT_FOUND') {
        return 'Código de barras não encontrado. Reabra a lista para atualizar.';
      }

      if (error.status === 404) {
        return 'Produto não encontrado.';
      }

      if (error.status === 403) {
        return 'Sem permissão para alterar códigos de barras.';
      }

      if (error.status === 400) {
        return 'Código de barras inválido.';
      }
    }

    return `Não foi possível ${action} o código de barras. Tente novamente.`;
  }
}
