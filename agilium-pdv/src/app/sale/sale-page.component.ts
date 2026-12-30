import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { AuthService } from '../auth.service';
import { OperatorService } from '../operations/operator.service';
import { addShortcutListener, normalizeShortcut } from '../shared/shortcuts';
import {
  CancelSaleDialogComponent,
} from './cancel-sale-dialog.component';
import { PaymentAdjustKind, PaymentDialogComponent } from './payment-dialog.component';
import {
  CompleteSaleRequest,
  CompleteSaleResponse,
  MAXIMUM_CANCEL_REASON_LENGTH,
  MAXIMUM_CUSTOMER_DOCUMENT_LENGTH,
  MAXIMUM_QUANTITY,
  MAXIMUM_SEARCH_QUERY_LENGTH,
  SALE_ACTIVE_STATUS,
  SALE_CANCEL_ITEM_TAG,
  SALE_CANCEL_TAG,
  SALE_DISCOUNT_TAG,
  SALE_INCREASE_TAG,
  SALE_TAG,
  SALE_VIEW_TAGS,
  SaleCartLine,
  SaleCustomer,
  SaleDetail,
  SaleLookups,
  SalePaymentLine,
  SaleProduct,
  formatMoney,
  formatQuantity,
  lineUnitPrice,
  parseDecimalInput,
  roundMoney,
  roundQuantity,
} from './sale.models';
import { SaleService } from './sale.service';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';
type SaleMode = 'idle' | 'new' | 'completed';

@Component({
  selector: 'app-sale-page',
  imports: [RouterLink, PaymentDialogComponent, CancelSaleDialogComponent],
  templateUrl: './sale-page.component.html',
  styleUrl: './sale-page.component.scss',
})
export class SalePageComponent implements OnInit, OnDestroy {
  private readonly service = inject(SaleService);
  private readonly operator = inject(OperatorService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private nextLineKey = 1;
  private removeShortcutListener: (() => void) | null = null;
  private lookupSubscription: Subscription | null = null;

  protected readonly state = signal<PageState>('loading');
  protected readonly lookups = signal<SaleLookups | null>(null);
  protected readonly cashOpen = signal(false);
  protected readonly cashNumber = signal<number | null>(null);
  protected readonly turnNumber = signal<number | null>(null);

  protected readonly query = signal('');
  protected readonly quantity = signal('1');
  protected readonly searching = signal(false);
  protected readonly searchResults = signal<SaleProduct[]>([]);
  protected readonly searchMessage = signal<string | null>(null);
  protected readonly cart = signal<SaleCartLine[]>([]);
  protected readonly increaseText = signal('');
  protected readonly discountText = signal('');

  protected readonly customerQuery = signal('');
  protected readonly customerResults = signal<SaleCustomer[]>([]);
  protected readonly customerSearching = signal(false);
  protected readonly customerMessage = signal<string | null>(null);
  protected readonly selectedCustomer = signal<SaleCustomer | null>(null);
  protected readonly customerDocument = signal('');

  protected readonly payments = signal<SalePaymentLine[]>([]);
  protected readonly paymentDialogOpen = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly receiptError = signal<string | null>(null);
  protected readonly completedSale = signal<CompleteSaleResponse | null>(null);
  protected readonly lastSaleDetail = signal<SaleDetail | null>(null);
  protected readonly newSaleActive = signal(false);

  protected readonly saleQuery = signal('');
  protected readonly saleDetail = signal<SaleDetail | null>(null);
  protected readonly saleLookupError = signal<string | null>(null);
  protected readonly saleLookupLoading = signal(false);
  protected readonly saleLookupHasContent = signal(false);
  protected readonly cancelDialogOpen = signal(false);
  protected readonly cancelSubmitting = signal(false);
  protected readonly cancelServerError = signal<string | null>(null);

  protected readonly canSale = computed(() => this.hasPermission(SALE_TAG));
  protected readonly canCancelItem = computed(() => this.hasPermission(SALE_CANCEL_ITEM_TAG));
  protected readonly canIncrease = computed(() => this.hasPermission(SALE_INCREASE_TAG));
  protected readonly canDiscount = computed(() => this.hasPermission(SALE_DISCOUNT_TAG));
  protected readonly canCancelSale = computed(() => this.hasPermission(SALE_CANCEL_TAG));
  protected readonly fiscalBlocked = computed(
    () => this.lookups()?.fiscalEmissionRequired === true,
  );

  protected readonly subtotal = computed(() =>
    roundMoney(this.cart().reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)),
  );
  protected readonly increase = computed(() => {
    const parsed = parseDecimalInput(this.increaseText());
    return parsed !== null && parsed > 0 ? parsed : 0;
  });
  protected readonly discount = computed(() => {
    const parsed = parseDecimalInput(this.discountText());
    return parsed !== null && parsed > 0 ? parsed : 0;
  });
  protected readonly total = computed(() =>
    roundMoney(this.subtotal() + this.increase() - this.discount()),
  );
  protected readonly paid = computed(() =>
    roundMoney(this.payments().reduce((sum, payment) => sum + payment.amount, 0)),
  );
  protected readonly remaining = computed(() =>
    roundMoney(Math.max(0, this.total() - this.paid())),
  );
  protected readonly change = computed(() => roundMoney(Math.max(0, this.paid() - this.total())));
  protected readonly canFinalize = computed(
    () =>
      this.canSale()
      && !this.submitting()
      && !this.fiscalBlocked()
      && this.cart().length > 0
      && this.payments().length > 0
      && this.paid() >= this.total(),
  );

  protected readonly itemCount = computed(() =>
    this.cart().reduce((sum, line) => sum + line.quantity, 0),
  );

  protected readonly saleInProgress = computed(
    () => this.newSaleActive() || this.cart().length > 0 || this.payments().length > 0,
  );
  protected readonly saleMode = computed<SaleMode>(() => {
    if (this.completedSale() !== null) {
      return 'completed';
    }

    return this.saleInProgress() ? 'new' : 'idle';
  });
  protected readonly operatorName = computed(
    () => this.auth.currentUser()?.displayName ?? null,
  );

  protected readonly maximumQueryLength = MAXIMUM_SEARCH_QUERY_LENGTH;

  ngOnInit(): void {
    if (!this.hasAnyPermission(SALE_VIEW_TAGS)) {
      this.state.set('forbidden');
      return;
    }

    this.removeShortcutListener = addShortcutListener((event) => this.handleShortcut(event));
    this.loadInitialData();
  }

  ngOnDestroy(): void {
    this.removeShortcutListener?.();
    this.removeShortcutListener = null;
    this.lookupSubscription?.unsubscribe();
    this.lookupSubscription = null;
  }

  protected handleShortcut(event: KeyboardEvent): void {
    if (event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }

    const shortcut = normalizeShortcut(event);
    if (shortcut.length === 0) {
      return;
    }

    if (this.paymentDialogOpen() || this.cancelDialogOpen()) {
      return;
    }

    if (shortcut === 'F12') {
      event.preventDefault();
      this.goBack();
      return;
    }

    if (this.state() !== 'ready' || !this.cashOpen()) {
      return;
    }

    switch (shortcut) {
      case 'F2':
        event.preventDefault();
        this.startNewSale();
        break;
      case 'F3':
        event.preventDefault();
        if (this.saleMode() === 'new') {
          this.focusElement('#sale-customer-query');
        } else {
          this.errorMessage.set('Inicie uma nova venda (F2) para identificar o cliente.');
        }
        break;
      case 'F5':
        event.preventDefault();
        this.focusElement(
          this.saleMode() === 'new' ? '#sale-product-query' : '#sale-quick-query',
        );
        break;
      case 'F7':
        event.preventDefault();
        this.cancelLastItem();
        break;
      case 'F8':
        event.preventDefault();
        this.focusElement('#sale-item-quantity');
        break;
      case 'F10':
        event.preventDefault();
        this.openPaymentDialog();
        break;
      case 'F11':
        event.preventDefault();
        this.cancelCurrentSale();
        break;
      default:
        break;
    }
  }

  protected cancelLastItem(): void {
    const cart = this.cart();
    if (cart.length === 0) {
      this.errorMessage.set('Nenhum item lançado para cancelar.');
      return;
    }

    this.removeItem(cart[cart.length - 1].key);
  }

  protected cancelCurrentSale(): void {
    if (!this.canCancelSale()) {
      this.errorMessage.set('Sem permissão para cancelar a venda.');
      return;
    }

    if (!this.saleInProgress()) {
      this.errorMessage.set('Nenhuma venda em andamento para cancelar.');
      return;
    }

    if (!window.confirm('Deseja realmente cancelar a venda em andamento?')) {
      return;
    }

    this.resetSale();
    this.completedSale.set(null);
    this.lastSaleDetail.set(null);
    this.successMessage.set('Venda em andamento cancelada.');
    this.errorMessage.set(null);
    this.receiptError.set(null);
    this.focusSoon('#sale-quick-query');
  }

  protected goBack(): void {
    if (this.saleInProgress()) {
      this.errorMessage.set(
        'Existe uma venda em andamento. Antes de fechar a tela, cancele ou conclua a venda atual.',
      );
      return;
    }

    void this.router.navigateByUrl('/operations');
  }

  protected onPaymentAdjust(kind: PaymentAdjustKind): void {
    this.paymentDialogOpen.set(false);
    const selector = kind === 'increase' ? '[data-input="increase"]' : '[data-input="discount"]';
    this.focusSoon(selector);
  }

  protected startSaleWithQuery(event: Event): void {
    event.preventDefault();
    if (!this.canSale() || this.saleInProgress()) {
      return;
    }

    if (this.query().trim().length === 0) {
      this.searchMessage.set('Informe o código, código de barras ou descrição do produto.');
      return;
    }

    this.newSaleActive.set(true);
    this.searchProducts(event);
  }

  private focusSoon(selector: string): void {
    setTimeout(() => this.focusElement(selector));
  }

  private focusElement(selector: string): void {
    const element = this.host.nativeElement.querySelector(selector);
    if (element === null) {
      return;
    }

    if (element instanceof HTMLInputElement) {
      element.focus();
      element.select();
      return;
    }

    if (element instanceof HTMLElement) {
      element.focus();
    }
  }

  protected reload(): void {
    this.errorMessage.set(null);
    this.loadInitialData();
  }

  protected updateQuery(event: Event): void {
    this.query.set(readValue(event));
  }

  protected updateQuantity(event: Event): void {
    this.quantity.set(readValue(event));
  }

  protected searchProducts(event: Event): void {
    event.preventDefault();
    this.searchMessage.set(null);
    this.errorMessage.set(null);

    const query = this.query().trim();
    if (query.length === 0) {
      this.searchMessage.set('Informe o código, código de barras ou descrição do produto.');
      return;
    }

    if (query.length > MAXIMUM_SEARCH_QUERY_LENGTH) {
      this.searchMessage.set(
        `A pesquisa deve ter no máximo ${MAXIMUM_SEARCH_QUERY_LENGTH} caracteres.`,
      );
      return;
    }

    const quantity = this.readQuantity();
    if (quantity === null) {
      return;
    }

    this.searching.set(true);
    this.service.searchProducts(query).subscribe({
      next: (products) => {
        this.searching.set(false);
        if (products.length === 0) {
          this.searchResults.set([]);
          this.searchMessage.set('Produto não localizado.');
          return;
        }

        if (products.length === 1) {
          this.searchResults.set([]);
          this.addProduct(products[0], quantity);
          return;
        }

        this.searchResults.set(products);
      },
      error: () => {
        this.searching.set(false);
        this.searchResults.set([]);
        this.searchMessage.set('Não foi possível pesquisar produtos. Tente novamente.');
      },
    });
  }

  protected selectProduct(product: SaleProduct): void {
    const quantity = this.readQuantity();
    if (quantity !== null) {
      this.addProduct(product, quantity);
    }
  }

  protected removeItem(key: number): void {
    if (!this.canCancelItem()) {
      this.errorMessage.set('Sem permissão para cancelar item da venda.');
      return;
    }

    this.cart.update((lines) => lines.filter((line) => line.key !== key));
    this.errorMessage.set(null);
  }

  protected updateIncrease(event: Event): void {
    const value = readValue(event);
    this.increaseText.set(value);
    if (parseDecimalInput(value) !== null && (parseDecimalInput(value) ?? 0) > 0) {
      this.discountText.set('');
    }
  }

  protected updateDiscount(event: Event): void {
    const value = readValue(event);
    this.discountText.set(value);
    if (parseDecimalInput(value) !== null && (parseDecimalInput(value) ?? 0) > 0) {
      this.increaseText.set('');
    }
  }

  protected updateCustomerQuery(event: Event): void {
    this.customerQuery.set(readValue(event));
  }

  protected updateCustomerDocument(event: Event): void {
    this.customerDocument.set(readValue(event));
  }

  protected searchCustomers(event: Event): void {
    event.preventDefault();
    this.customerMessage.set(null);
    const query = this.customerQuery().trim();
    if (query.length === 0) {
      this.customerMessage.set('Informe o código, nome ou CPF/CNPJ do cliente.');
      return;
    }

    if (query.length > MAXIMUM_SEARCH_QUERY_LENGTH) {
      this.customerMessage.set(
        `A pesquisa deve ter no máximo ${MAXIMUM_SEARCH_QUERY_LENGTH} caracteres.`,
      );
      return;
    }

    this.customerSearching.set(true);
    this.service.searchCustomers(query).subscribe({
      next: (customers) => {
        this.customerSearching.set(false);
        if (customers.length === 0) {
          this.customerResults.set([]);
          this.customerMessage.set('Cliente não localizado.');
          return;
        }

        if (customers.length === 1) {
          this.customerResults.set([]);
          this.selectCustomer(customers[0]);
          return;
        }

        this.customerResults.set(customers);
      },
      error: () => {
        this.customerSearching.set(false);
        this.customerResults.set([]);
        this.customerMessage.set('Não foi possível pesquisar clientes. Tente novamente.');
      },
    });
  }

  protected selectCustomer(customer: SaleCustomer): void {
    this.newSaleActive.set(true);
    this.selectedCustomer.set(customer);
    this.customerDocument.set(customer.document ?? '');
    this.customerResults.set([]);
    this.customerQuery.set('');
    this.customerMessage.set(null);
  }

  protected clearCustomer(): void {
    this.selectedCustomer.set(null);
    this.customerDocument.set('');
    this.customerMessage.set(null);
  }

  protected openPaymentDialog(): void {
    this.errorMessage.set(null);
    if (this.cart().length === 0) {
      this.errorMessage.set('Inclua ao menos um produto antes de efetuar o pagamento.');
      return;
    }

    if (this.total() <= 0) {
      this.errorMessage.set('O total da venda deve ser maior que zero.');
      return;
    }

    if (this.discount() > 0 && this.discount() >= this.subtotal()) {
      this.errorMessage.set('O desconto deve ser menor que o subtotal da venda.');
      return;
    }

    this.paymentDialogOpen.set(true);
  }

  protected onPaymentsConfirmed(payments: SalePaymentLine[]): void {
    this.payments.set(payments);
    this.paymentDialogOpen.set(false);
    this.errorMessage.set(null);
  }

  protected onPaymentCancelled(): void {
    this.paymentDialogOpen.set(false);
  }

  protected removePayment(key: number): void {
    this.payments.update((lines) => lines.filter((line) => line.key !== key));
  }

  protected finishSale(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.receiptError.set(null);

    const cart = this.cart();
    if (cart.length === 0) {
      this.errorMessage.set('Inclua ao menos um produto para finalizar a venda.');
      return;
    }

    if (this.discount() > 0 && this.discount() >= this.subtotal()) {
      this.errorMessage.set('O desconto deve ser menor que o subtotal da venda.');
      return;
    }

    const document = this.customerDocument().trim();
    if (document.length > MAXIMUM_CUSTOMER_DOCUMENT_LENGTH) {
      this.errorMessage.set(
        `O CPF/CNPJ deve ter no máximo ${MAXIMUM_CUSTOMER_DOCUMENT_LENGTH} caracteres.`,
      );
      return;
    }

    const payments = this.payments();
    if (payments.length === 0 || this.paid() < this.total()) {
      this.errorMessage.set('Efetue o pagamento antes de finalizar a venda.');
      return;
    }

    if (this.fiscalBlocked()) {
      this.errorMessage.set(
        'Esta empresa exige emissão de NFC-e; a conclusão da venda pelo PDV não está habilitada.',
      );
      return;
    }

    const request: CompleteSaleRequest = {
      customerId: this.selectedCustomer()?.customerId,
      customerDocument: document.length > 0 ? document : undefined,
      increase: this.increase(),
      discount: this.discount(),
      items: cart.map((line) => ({
        productId: line.productId,
        quantity: roundQuantity(line.quantity),
      })),
      payments: payments.map((payment) => ({
        currencyId: payment.currencyId,
        amount: payment.amount,
        nsu: payment.nsu,
        installments: payment.installments > 0 ? payment.installments : undefined,
        voucherId: payment.voucherId,
      })),
    };

    this.submitting.set(true);
    this.service.completeSale(request).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.completedSale.set(response);
        this.lastSaleDetail.set(null);
        this.successMessage.set(
          `Venda nº ${response.number} registrada. Total ${formatMoney(response.total)} · Troco ${formatMoney(response.change)}.`,
        );
        this.resetSale();
        this.loadSaleDetail(response.saleId, true);
        this.focusSoon('#sale-quick-query');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(this.describeSaleError(error));
      },
    });
  }

  protected startNewSale(): void {
    if (this.submitting()) {
      return;
    }

    if (this.saleInProgress()) {
      this.errorMessage.set(
        'Já existe uma venda em andamento. Conclua ou cancele a venda atual (F11) antes de iniciar uma nova.',
      );
      return;
    }

    this.resetSale();
    this.completedSale.set(null);
    this.lastSaleDetail.set(null);
    this.successMessage.set(null);
    this.errorMessage.set(null);
    this.receiptError.set(null);
    this.newSaleActive.set(true);
    this.focusSoon('#sale-product-query');
  }

  protected updateSaleQuery(event: Event): void {
    const value = readValue(event);
    this.saleQuery.set(value);
    if (value.length > 0) {
      this.saleLookupHasContent.set(true);
    }
  }

  protected lookupSale(event: Event): void {
    event.preventDefault();
    this.lookupSaleById();
  }

  protected clearSaleLookup(): void {
    this.lookupSubscription?.unsubscribe();
    this.lookupSubscription = null;
    this.saleQuery.set('');
    this.saleDetail.set(null);
    this.saleLookupError.set(null);
    this.saleLookupLoading.set(false);
    this.saleLookupHasContent.set(false);
    this.closeCancelDialog();
    this.focusElement('#sale-lookup-id');
  }

  protected lookupSaleById(): void {
    this.saleLookupError.set(null);
    this.saleLookupHasContent.set(true);
    const number = this.saleQuery().trim();
    if (!/^\d{1,9}$/.test(number) || Number(number) <= 0) {
      this.saleLookupError.set(
        'Informe o número sequencial da venda no caixa aberto (somente números, maior que zero).',
      );
      return;
    }

    this.lookupSubscription?.unsubscribe();
    this.saleLookupLoading.set(true);
    this.lookupSubscription = this.service.getSaleByNumber(number).subscribe({
      next: (detail) => {
        this.saleLookupLoading.set(false);
        this.lookupSubscription = null;
        this.saleDetail.set(detail);
      },
      error: (error: unknown) => {
        this.saleLookupLoading.set(false);
        this.lookupSubscription = null;
        this.saleDetail.set(null);
        this.saleLookupError.set(this.describeLookupError(error, number));
      },
    });
  }

  protected openCancelDialog(): void {
    this.cancelServerError.set(null);
    this.errorMessage.set(null);
    const detail = this.saleDetail();
    if (detail === null) {
      this.errorMessage.set('Consulte uma venda antes de cancelar.');
      return;
    }

    if (detail.status !== SALE_ACTIVE_STATUS) {
      this.errorMessage.set('Somente vendas ativas podem ser canceladas.');
      return;
    }

    this.cancelDialogOpen.set(true);
  }

  protected closeCancelDialog(): void {
    this.cancelDialogOpen.set(false);
    this.cancelServerError.set(null);
  }

  protected confirmCancelSale(reason: string): void {
    const detail = this.saleDetail();
    if (detail === null) {
      this.cancelDialogOpen.set(false);
      return;
    }

    this.cancelSubmitting.set(true);
    this.cancelServerError.set(null);
    this.service.cancelSale(detail.saleId, reason).subscribe({
      next: (response) => {
        this.cancelSubmitting.set(false);
        this.cancelDialogOpen.set(false);
        this.successMessage.set(`Venda nº ${response.number} cancelada com sucesso.`);
        this.loadSaleDetail(detail.saleId, false);
      },
      error: (error: unknown) => {
        this.cancelSubmitting.set(false);
        this.cancelServerError.set(this.describeCancelError(error));
      },
    });
  }

  protected printLastReceipt(): void {
    const detail = this.lastSaleDetail();
    if (detail === null) {
      this.receiptError.set('Detalhe da venda ainda não disponível para impressão.');
      return;
    }

    this.printSale(detail);
  }

  protected printSaleDetail(): void {
    const detail = this.saleDetail();
    if (detail === null) {
      return;
    }

    this.printSale(detail);
  }

  protected formatMoney(value: number): string {
    return formatMoney(value);
  }

  protected formatQuantity(value: number): string {
    return formatQuantity(value);
  }

  protected lineTotal(line: SaleCartLine): number {
    return roundMoney(line.unitPrice * line.quantity);
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
    if (match === null) {
      return value;
    }

    return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}:${match[6] ?? '00'}`;
  }

  protected isSaleActive(detail: SaleDetail): boolean {
    return detail.status === SALE_ACTIVE_STATUS;
  }

  protected customerLabel(detail: SaleDetail): string {
    if (detail.customerName) {
      return detail.customerDocument
        ? `${detail.customerName} (${detail.customerDocument})`
        : detail.customerName;
    }
    return detail.customerDocument ?? 'Consumidor não identificado';
  }

  private loadInitialData(): void {
    this.state.set('loading');
    forkJoin({
      lookups: this.service.getLookups(),
      status: this.operator.getStatus(),
    }).subscribe({
      next: ({ lookups, status }) => {
        this.lookups.set(lookups);
        this.cashOpen.set(status.cash !== null);
        this.cashNumber.set(status.cash?.number ?? null);
        this.turnNumber.set(status.turn?.number ?? null);
        this.state.set('ready');
        if (status.cash !== null && this.canSale() && !this.saleInProgress()) {
          this.focusSoon('#sale-quick-query');
        }
      },
      error: (error: unknown) => {
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private readQuantity(): number | null {
    const quantity = parseQuantity(this.quantity());
    if (quantity === null || quantity <= 0) {
      this.searchMessage.set('Quantidade inválida. Informe um número maior que zero.');
      return null;
    }

    if (quantity > MAXIMUM_QUANTITY) {
      this.searchMessage.set('Quantidade muito grande.');
      return null;
    }

    return quantity;
  }

  private addProduct(product: SaleProduct, quantity: number): void {
    this.searchMessage.set(null);
    this.errorMessage.set(null);
    this.newSaleActive.set(true);

    const lookups = this.lookups();
    if (lookups !== null && !lookups.negativeStockAllowed && product.components.length === 0) {
      const existing = this.cart()
        .filter((line) => line.productId === product.productId)
        .reduce((sum, line) => sum + line.quantity, 0);
      if (existing + quantity > roundQuantity(product.stockQuantity)) {
        this.searchMessage.set(
          `Não há estoque disponível para realizar a venda desse produto. Quantidade disponível: ${formatQuantity(Math.max(0, product.stockQuantity - existing))}.`,
        );
        return;
      }
    }

    this.cart.update((lines) => {
      const index = lines.findIndex((line) => line.productId === product.productId);
      if (index >= 0) {
        return lines.map((line, position) =>
          position === index
            ? { ...line, quantity: roundQuantity(line.quantity + quantity) }
            : line,
        );
      }

      return [
        ...lines,
        {
          key: this.nextLineKey++,
          productId: product.productId,
          code: product.code,
          name: product.name,
          unit: product.unit,
          productType: product.productType,
          unitPrice: lineUnitPrice(product),
          quantity: roundQuantity(quantity),
          components: product.components,
        },
      ];
    });

    this.query.set('');
    this.quantity.set('1');
    this.searchResults.set([]);
  }

  private resetSale(): void {
    this.newSaleActive.set(false);
    this.cart.set([]);
    this.increaseText.set('');
    this.discountText.set('');
    this.selectedCustomer.set(null);
    this.customerDocument.set('');
    this.customerQuery.set('');
    this.customerResults.set([]);
    this.customerMessage.set(null);
    this.payments.set([]);
    this.query.set('');
    this.quantity.set('1');
    this.searchResults.set([]);
    this.searchMessage.set(null);
  }

  private loadSaleDetail(saleId: string, silent: boolean): void {
    this.service.getSale(saleId).subscribe({
      next: (detail) => {
        if (silent) {
          this.lastSaleDetail.set(detail);
        }
        this.saleDetail.set(detail);
        this.saleQuery.set(String(detail.number));
        this.saleLookupError.set(null);
        this.saleLookupHasContent.set(true);
      },
      error: () => {
        if (!silent) {
          this.saleLookupError.set('Não foi possível atualizar o detalhe da venda.');
        }
      },
    });
  }

  private printSale(detail: SaleDetail): void {
    this.receiptError.set(null);
    const printWindow = window.open('', '_blank', 'width=420,height=760');
    if (printWindow === null) {
      this.receiptError.set(
        'Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups.',
      );
      return;
    }

    printWindow.document.open();
    printWindow.document.write(this.buildReceiptHtml(detail));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  private buildReceiptHtml(detail: SaleDetail): string {
    const items = detail.items
      .map(
        (item) =>
          '<tr>' +
          `<td>${escapeHtml(String(item.sequence))}</td>` +
          `<td>${escapeHtml(`${item.productCode} ${item.productName}`)}</td>` +
          `<td class="num">${escapeHtml(formatQuantity(item.quantity))}</td>` +
          `<td class="num">${escapeHtml(formatMoney(item.unitPrice))}</td>` +
          `<td class="num">${escapeHtml(formatMoney(item.total))}</td>` +
          '</tr>',
      )
      .join('');

    const payments = detail.payments
      .map(
        (payment) =>
          '<tr>' +
          `<td>${escapeHtml(payment.currencyName)}</td>` +
          `<td class="num">${escapeHtml(formatMoney(payment.amount))}</td>` +
          `<td class="num">${escapeHtml(formatMoney(payment.change))}</td>` +
          '</tr>',
      )
      .join('');

    const change = detail.payments.reduce((sum, payment) => sum + payment.change, 0);
    const customer = this.customerLabel(detail);

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Cupom da venda ${detail.number}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; margin: 12px; color: #111; }
  h1 { font-size: 13px; text-align: center; margin: 0 0 8px; }
  .line { display: flex; justify-content: space-between; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  th, td { border-bottom: 1px dashed #bbb; padding: 2px 3px; text-align: left; font-size: 10px; }
  .num { text-align: right; }
  .total { font-weight: bold; }
</style>
</head>
<body>
  <h1>AGILIUM PDV — CUPOM NÃO FISCAL</h1>
  <div class="line"><span>Venda nº ${detail.number}</span><span>Caixa nº ${detail.cashNumber}</span></div>
  <div class="line"><span>Data</span><span>${escapeHtml(this.formatDateTime(detail.soldAt))}</span></div>
  <div class="line"><span>Cliente</span><span>${escapeHtml(customer)}</span></div>
  <table>
    <thead><tr><th>Item</th><th>Produto</th><th>Qtd</th><th>Unit.</th><th>Total</th></tr></thead>
    <tbody>${items}</tbody>
  </table>
  <table>
    <thead><tr><th>Pagamento</th><th>Valor</th><th>Troco</th></tr></thead>
    <tbody>${payments}</tbody>
  </table>
  <div class="line"><span>Subtotal</span><span>${escapeHtml(formatMoney(detail.amount))}</span></div>
  <div class="line"><span>Acréscimo</span><span>${escapeHtml(formatMoney(detail.increase))}</span></div>
  <div class="line"><span>Desconto</span><span>${escapeHtml(formatMoney(detail.discount))}</span></div>
  <div class="line total"><span>Total</span><span>${escapeHtml(formatMoney(detail.total))}</span></div>
  <div class="line"><span>Troco</span><span>${escapeHtml(formatMoney(change))}</span></div>
</body>
</html>`;
  }

  private describeSaleError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível concluir a venda. Tente novamente.';
    }

    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV. Verifique se ela está disponível.';
    }

    const code = this.getErrorText(error, 'error');
    const openMachine = this.getErrorText(error, 'openMachineName');
    const productName = this.getErrorText(error, 'productName');
    const currencyName = this.getErrorText(error, 'currencyName');
    const available = this.getNumber(error, 'availableQuantity');

    switch (code) {
      case 'CASH_NOT_OPEN':
        return 'Nenhum caixa aberto para concluir a venda.';
      case 'CASH_OPENED_ON_ANOTHER_MACHINE':
        return openMachine
          ? `O caixa foi aberto em outra máquina (${openMachine}).`
          : 'O caixa foi aberto em outra máquina.';
      case 'PDV_WITHOUT_STOCK':
        return 'O ponto de venda do caixa não está associado a um estoque.';
      case 'FISCAL_EMISSION_REQUIRED':
        return 'Esta empresa exige emissão de NFC-e; a conclusão da venda pelo PDV não está habilitada.';
      case 'CUSTOMER_NOT_FOUND':
        return 'Cliente não encontrado.';
      case 'PRODUCT_NOT_FOUND':
        return 'Produto não encontrado. Revise os itens da venda.';
      case 'PRODUCT_INACTIVE':
        return productName ? `Produto inativo: ${productName}.` : 'Produto inativo na venda.';
      case 'INSUFFICIENT_STOCK':
        return available !== null
          ? `Estoque insuficiente para ${productName ?? 'o produto'} (disponível: ${formatQuantity(available)}).`
          : 'Estoque insuficiente para concluir a venda.';
      case 'INCREASE_NOT_ALLOWED':
        return 'Sem permissão para aplicar acréscimo na venda.';
      case 'DISCOUNT_NOT_ALLOWED':
        return 'Sem permissão para aplicar desconto na venda.';
      case 'CURRENCY_NOT_FOUND':
        return 'Forma de pagamento não encontrada.';
      case 'CURRENCY_INACTIVE':
        return currencyName
          ? `Forma de pagamento inativa: ${currencyName}.`
          : 'Forma de pagamento inativa.';
      case 'VOUCHER_NOT_FOUND':
        return 'Vale não localizado.';
      case 'VOUCHER_NOT_ACTIVE':
        return 'Vale não está ativo para utilização.';
      case 'INSUFFICIENT_PAYMENT':
        return 'Pagamento insuficiente para o total da venda.';
      case 'CHANGE_NOT_ALLOWED':
        return 'As formas de pagamento sem troco já quitam a venda; não é possível dar troco.';
      case 'PDV_SALE_CONFLICT':
        return 'Conflito ao gravar a venda. Tente novamente.';
      case 'PDV_SALE_REFERENCE_MISSING':
        return 'Referência inválida nos itens ou pagamentos da venda.';
      case 'PDV_SALE_IN_USE':
        return 'Venda possui vínculos que impedem a operação.';
      case 'ACTOR_NOT_IDENTIFIED':
        return 'A sessão não possui empresa/usuário válidos.';
      default:
        if (error.status === 400) {
          const detail = this.firstValidationError(error);
          return detail
            ? `Dados inválidos na venda: ${detail}`
            : 'Dados inválidos na venda. Revise os itens, o desconto e o pagamento.';
        }
        if (error.status === 503) {
          return 'A API do PDV está temporariamente indisponível.';
        }
        return 'Não foi possível concluir a venda. Tente novamente.';
    }
  }

  private describeLookupError(error: unknown, number: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível consultar a venda. Tente novamente.';
    }
    if (error.status === 404) {
      return `Venda nº ${number} não encontrada no caixa aberto.`;
    }
    if (error.status === 409) {
      return 'Não existe caixa aberto para este operador; não é possível consultar vendas do caixa.';
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV.';
    }
    return 'Não foi possível consultar a venda. Tente novamente.';
  }

  private describeCancelError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível cancelar a venda. Tente novamente.';
    }

    const code = this.getErrorText(error, 'error');
    switch (code) {
      case 'SALE_NOT_FOUND':
        return 'Venda não encontrada para a empresa informada.';
      case 'SALE_NOT_CANCELLABLE':
        return 'A venda não está ativa ou o caixa não está aberto; não é possível cancelar.';
      case 'SALE_HAS_FISCAL_DOCUMENT':
        return 'Esta venda possui NFC-e emitida; o cancelamento fiscal não está disponível por aqui.';
      case 'ACTOR_NOT_IDENTIFIED':
        return 'A sessão não possui empresa/usuário válidos.';
      default:
        if (error.status === 400) {
          const detail = this.firstValidationError(error);
          return detail
            ? `Dados inválidos no cancelamento: ${detail}`
            : `A justificativa deve ter pelo menos 15 e no máximo ${MAXIMUM_CANCEL_REASON_LENGTH} caracteres.`;
        }
        if (error.status === 0) {
          return 'Não foi possível conectar à API do PDV.';
        }
        return 'Não foi possível cancelar a venda. Tente novamente.';
    }
  }

  private firstValidationError(error: HttpErrorResponse): string | null {
    const body: unknown = error.error;
    if (
      typeof body === 'object'
      && body !== null
      && 'errors' in body
      && typeof (body as { errors?: unknown }).errors === 'object'
      && (body as { errors?: unknown }).errors !== null
    ) {
      const errors = (body as { errors: Record<string, unknown> }).errors;
      for (const value of Object.values(errors)) {
        if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
          return value[0];
        }
      }
    }
    return null;
  }

  private getErrorText(error: HttpErrorResponse, key: string): string | null {
    const body: unknown = error.error;
    if (
      typeof body === 'object'
      && body !== null
      && key in body
      && typeof (body as Record<string, unknown>)[key] === 'string'
    ) {
      return (body as Record<string, unknown>)[key] as string;
    }
    return null;
  }

  private getNumber(error: HttpErrorResponse, key: string): number | null {
    const body: unknown = error.error;
    if (
      typeof body === 'object'
      && body !== null
      && key in body
      && typeof (body as Record<string, unknown>)[key] === 'number'
    ) {
      return (body as Record<string, unknown>)[key] as number;
    }
    return null;
  }

  private hasAnyPermission(tags: readonly string[]): boolean {
    const permissions = this.auth.currentUser()?.permissions ?? [];
    return tags.some((tag) => permissions.includes(tag));
  }

  private hasPermission(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}

function readValue(event: Event): string {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.value;
  }
  return '';
}

function parseQuantity(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, '');
  if (trimmed.length === 0) {
    return null;
  }

  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return roundQuantity(parsed);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
