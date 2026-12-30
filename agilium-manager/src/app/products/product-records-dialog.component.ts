import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  PRODUCT_CLIENT_PRICE_DIFFERENCES,
  PRODUCT_CLIENT_PRICE_VALUE_TYPES,
  ProductClientPrice,
  ProductClientPriceLookup,
  ProductPriceHistoryEntry,
  ProductStockMovement,
  productClientPriceCharge,
  productClientPriceDifferenceLabel,
  productClientPriceValueTypeLabel,
  productStockMovementTypeLabel,
} from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

export type ProductRecordKind = 'stock' | 'price-history' | 'client-prices';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'app-product-records-dialog',
  templateUrl: './product-records-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './product-records-dialog.component.scss'],
})
export class ProductRecordsDialogComponent implements OnInit {
  private readonly directory = inject(ProductDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly productId = input.required<string>();
  readonly productLabel = input<string>('');
  readonly productPrice = input(0);
  readonly kind = input.required<ProductRecordKind>();
  readonly canUpdate = input(false);
  readonly cancelled = output<void>();

  protected readonly state = signal<DialogState>('loading');
  protected readonly movements = signal<ProductStockMovement[]>([]);
  protected readonly priceHistory = signal<ProductPriceHistoryEntry[]>([]);
  protected readonly clientPrices = signal<ProductClientPrice[]>([]);

  protected readonly title = computed(() => {
    switch (this.kind()) {
      case 'stock':
        return 'Movimentação de estoque';
      case 'price-history':
        return 'Histórico de preços';
      default:
        return 'Preços diferenciados por cliente';
    }
  });

  protected readonly clientLookups = signal<ProductClientPriceLookup[]>([]);
  protected readonly clientLookupsUnavailable = signal(false);
  protected readonly selectedClientId = signal('');
  protected readonly selectedDifferenceType = signal('1');
  protected readonly selectedValueType = signal('1');
  protected readonly clientPriceValue = signal('');
  protected readonly clientPriceError = signal<string | null>(null);
  protected readonly savingClientPrice = signal(false);
  protected readonly removingClientPriceId = signal<string | null>(null);

  protected readonly movementTypeLabel = productStockMovementTypeLabel;
  protected readonly differenceLabel = productClientPriceDifferenceLabel;
  protected readonly valueTypeLabel = productClientPriceValueTypeLabel;
  protected readonly differences = PRODUCT_CLIENT_PRICE_DIFFERENCES;
  protected readonly valueTypes = PRODUCT_CLIENT_PRICE_VALUE_TYPES;

  protected readonly showClientPriceForm = computed(
    () =>
      this.kind() === 'client-prices'
      && this.canUpdate()
      && (this.state() === 'ready' || this.state() === 'empty'),
  );

  ngOnInit(): void {
    this.load();
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cancel();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected retry(): void {
    this.load();
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  protected formatValue(row: ProductClientPrice): string {
    return row.valueType === 1 ? `${this.formatPrice(row.value)} %` : this.formatPrice(row.value);
  }

  protected chargeText(row: ProductClientPrice): string {
    const charge = productClientPriceCharge(
      this.productPrice(),
      row.differenceType,
      row.valueType,
      row.value,
    );
    return charge === null ? '—' : this.formatPrice(charge);
  }

  protected updateClient(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.selectedClientId.set(event.target.value);
      this.clientPriceError.set(null);
    }
  }

  protected updateDifferenceType(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.selectedDifferenceType.set(event.target.value);
      this.clientPriceError.set(null);
    }
  }

  protected updateValueType(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.selectedValueType.set(event.target.value);
      this.clientPriceError.set(null);
    }
  }

  protected updateClientPriceValue(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.clientPriceValue.set(event.target.value);
      this.clientPriceError.set(null);
    }
  }

  protected addClientPrice(event: Event): void {
    event.preventDefault();
    const clientId = this.selectedClientId().trim();
    if (clientId.length === 0) {
      this.clientPriceError.set('Selecione um cliente.');
      return;
    }

    const rawValue = this.clientPriceValue().trim().replace(',', '.');
    if (rawValue.length === 0) {
      this.clientPriceError.set('Preencha o valor.');
      return;
    }

    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0) {
      this.clientPriceError.set('Informe um valor válido.');
      return;
    }

    const differenceType = Number(this.selectedDifferenceType());
    const valueType = Number(this.selectedValueType());
    if (differenceType === 1 && valueType === 1 && value >= 100) {
      this.clientPriceError.set('O desconto aplicado não pode ser maior ou igual a 100%.');
      return;
    }

    if (differenceType === 1 && valueType === 2 && value >= this.productPrice()) {
      this.clientPriceError.set(
        `O desconto aplicado não pode ser maior ou igual ao preço do produto (${this.formatPrice(this.productPrice())}).`,
      );
      return;
    }

    this.clientPriceError.set(null);
    this.savingClientPrice.set(true);
    this.directory
      .addClientPrice(this.productId(), { clientId, differenceType, valueType, value })
      .subscribe({
        next: () => {
          this.savingClientPrice.set(false);
          this.clientPriceValue.set('');
          this.reloadClientPrices();
        },
        error: (error: unknown) => {
          this.savingClientPrice.set(false);
          this.clientPriceError.set(this.clientPriceErrorMessage(error, 'adicionar'));
        },
      });
  }

  protected removeClientPrice(row: ProductClientPrice): void {
    if (!window.confirm('Deseja realmente excluir o preço diferenciado selecionado?')) {
      return;
    }

    this.clientPriceError.set(null);
    this.removingClientPriceId.set(row.id);
    this.directory.deleteClientPrice(this.productId(), row.id).subscribe({
      next: () => {
        this.removingClientPriceId.set(null);
        this.reloadClientPrices();
      },
      error: (error: unknown) => {
        this.removingClientPriceId.set(null);
        this.clientPriceError.set(this.clientPriceErrorMessage(error, 'excluir'));
      },
    });
  }

  private load(): void {
    this.state.set('loading');
    const productId = this.productId();
    switch (this.kind()) {
      case 'stock':
        this.directory.getStockMovements(productId).subscribe({
          next: (rows) => {
            this.movements.set(rows);
            this.state.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.fail(error),
        });
        return;
      case 'price-history':
        this.directory.getPriceHistory(productId).subscribe({
          next: (rows) => {
            this.priceHistory.set(rows);
            this.state.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.fail(error),
        });
        return;
      default:
        if (this.canUpdate()) {
          this.loadClientLookups();
        }

        this.directory.getClientPrices(productId).subscribe({
          next: (rows) => {
            this.clientPrices.set(rows);
            this.state.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.fail(error),
        });
    }
  }

  private reloadClientPrices(): void {
    this.directory.getClientPrices(this.productId()).subscribe({
      next: (rows) => {
        this.clientPrices.set(rows);
        this.state.set(rows.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadClientLookups(): void {
    this.directory.getClientPriceLookups(this.productId()).subscribe({
      next: (clients) => {
        this.clientLookups.set(clients);
        this.clientLookupsUnavailable.set(false);
      },
      error: () => {
        this.clientLookups.set([]);
        this.clientLookupsUnavailable.set(true);
      },
    });
  }

  private clientPriceErrorMessage(error: unknown, action: 'adicionar' | 'excluir'): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        if (body?.errors?.['value']) {
          return 'Valor inválido: o desconto deve ser menor que 100% ou menor que o preço do produto.';
        }

        if (body?.errors?.['clientId']) {
          return 'Cliente não encontrado ou inativo.';
        }

        return 'Verifique os dados informados.';
      }

      if (error.status === 403) {
        return 'Sem permissão para alterar preços diferenciados.';
      }

      if (error.status === 404 && body?.error === 'CLIENT_PRICE_NOT_FOUND') {
        return 'Preço diferenciado não encontrado. Reabra a sublista para atualizar.';
      }

      if (error.status === 404) {
        return 'Produto não encontrado.';
      }
    }

    return `Não foi possível ${action} o preço diferenciado. Tente novamente.`;
  }

  private fail(error: unknown): void {
    this.state.set(
      error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
    );
  }
}
