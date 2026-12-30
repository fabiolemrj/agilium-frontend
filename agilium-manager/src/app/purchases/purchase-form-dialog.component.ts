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
  PURCHASE_CEST_MAX_LENGTH,
  PURCHASE_DEFAULT_CFOP,
  PURCHASE_DESCRIPTION_MAX_LENGTH,
  PURCHASE_DOCUMENT_TYPES,
  PURCHASE_EAN_MAX_LENGTH,
  PURCHASE_INVOICE_KEY_MAX_LENGTH,
  PURCHASE_INVOICE_NUMBER_MAX_LENGTH,
  PURCHASE_INVOICE_SERIE_MAX_LENGTH,
  PURCHASE_NCM_MAX_LENGTH,
  PURCHASE_OBSERVATION_MAX_LENGTH,
  PURCHASE_UNIT_MAX_LENGTH,
  PurchaseItemDetail,
  PurchaseItemRequest,
  PurchaseProductOption,
  PurchaseShiftOption,
  PurchaseStockOption,
  PurchaseSupplierOption,
  PurchaseUnitOption,
  PurchaseWriteRequest,
} from './purchase-directory.models';
import { PurchaseDirectoryService } from './purchase-directory.service';

interface ItemForm {
  key: number;
  productId: string;
  productLabel: string;
  description: string;
  unit: string;
  quantity: string;
  relation: string;
  unitPrice: string;
  stockId: string;
  cfop: string;
  ean: string;
  ncm: string;
  cest: string;
  newSalePrice: string;
}

interface ProductChoice {
  id: string;
  label: string;
  relation: number;
}

type AmountField =
  | 'icmsWithheld'
  | 'icms'
  | 'ipi'
  | 'freight'
  | 'insurance'
  | 'others'
  | 'discount'
  | 'exemption';

type ItemField = 'productId' | 'description' | 'unit' | 'quantity' | 'relation' | 'unitPrice'
  | 'stockId' | 'cfop' | 'ean' | 'ncm' | 'cest' | 'newSalePrice';

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (normalized.length === 0) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function numberText(value: number): string {
  return value > 0 ? String(value) : '';
}

function toFormRow(item: PurchaseItemDetail, key: number): ItemForm {
  return {
    key,
    productId: item.productId ?? '',
    productLabel:
      item.productId !== null
        ? `${item.productCode ?? ''} — ${item.productName ?? ''}`.trim()
        : '',
    description: item.description,
    unit: item.unit,
    quantity: String(item.quantity),
    relation: numberText(item.relation),
    unitPrice: String(item.unitPrice),
    stockId: item.stockId ?? '',
    cfop: String(item.cfop),
    ean: item.ean ?? '',
    ncm: item.ncm ?? '',
    cest: item.cest ?? '',
    newSalePrice: numberText(item.newSalePrice),
  };
}

@Component({
  selector: 'app-purchase-form-dialog',
  templateUrl: './purchase-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './purchase-form-dialog.component.scss'],
})
export class PurchaseFormDialogComponent implements OnInit {
  private readonly directory = inject(PurchaseDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private nextRowKey = 1;

  readonly purchaseId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly searchingProducts = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly itemsError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly readOnly = signal(false);

  protected readonly suppliers = signal<PurchaseSupplierOption[]>([]);
  protected readonly shifts = signal<PurchaseShiftOption[]>([]);
  protected readonly stocks = signal<PurchaseStockOption[]>([]);
  protected readonly units = signal<PurchaseUnitOption[]>([]);
  protected readonly productOptions = signal<PurchaseProductOption[]>([]);
  protected readonly productSearch = signal('');

  protected readonly supplierId = signal('');
  protected readonly shiftId = signal('');
  protected readonly documentType = signal(1);
  protected readonly purchasedAt = signal(today());
  protected readonly invoiceDate = signal(today());
  protected readonly invoiceNumber = signal('');
  protected readonly invoiceSerie = signal('');
  protected readonly invoiceKey = signal('');
  protected readonly cfop = signal(String(PURCHASE_DEFAULT_CFOP));
  protected readonly icmsWithheld = signal('');
  protected readonly icms = signal('');
  protected readonly ipi = signal('');
  protected readonly freight = signal('');
  protected readonly insurance = signal('');
  protected readonly others = signal('');
  protected readonly discount = signal('');
  protected readonly exemption = signal('');
  protected readonly observation = signal('');
  protected readonly rows = signal<ItemForm[]>([]);

  protected readonly isEdit = () => this.purchaseId() !== null;
  protected readonly documentTypes = PURCHASE_DOCUMENT_TYPES;
  protected readonly defaultCfop = PURCHASE_DEFAULT_CFOP;
  protected readonly descriptionMaxLength = PURCHASE_DESCRIPTION_MAX_LENGTH;
  protected readonly unitMaxLength = PURCHASE_UNIT_MAX_LENGTH;
  protected readonly observationMaxLength = PURCHASE_OBSERVATION_MAX_LENGTH;
  protected readonly eanMaxLength = PURCHASE_EAN_MAX_LENGTH;
  protected readonly ncmMaxLength = PURCHASE_NCM_MAX_LENGTH;
  protected readonly cestMaxLength = PURCHASE_CEST_MAX_LENGTH;
  protected readonly invoiceNumberMaxLength = PURCHASE_INVOICE_NUMBER_MAX_LENGTH;
  protected readonly invoiceSerieMaxLength = PURCHASE_INVOICE_SERIE_MAX_LENGTH;
  protected readonly invoiceKeyMaxLength = PURCHASE_INVOICE_KEY_MAX_LENGTH;

  protected readonly totalProducts = computed(() =>
    this.rows().reduce(
      (sum, row) => sum + (parseDecimal(row.quantity) ?? 0) * (parseDecimal(row.unitPrice) ?? 0),
      0,
    ),
  );

  protected readonly total = computed(() => {
    const totalProducts = this.totalProducts();
    const add = (value: string) => parseDecimal(value) ?? 0;
    return (
      totalProducts +
      add(this.icms()) +
      add(this.ipi()) +
      add(this.freight()) +
      add(this.insurance()) +
      add(this.others()) -
      (add(this.exemption()) + add(this.discount()) + add(this.icmsWithheld()))
    );
  });

  ngOnInit(): void {
    const id = this.purchaseId();
    if (id === null) {
      this.loadLookups(() => queueMicrotask(() => this.dialog()?.nativeElement.focus()));
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.readOnly.set(detail.imported);
        this.supplierId.set(detail.supplierId ?? '');
        this.shiftId.set(detail.shiftId ?? '');
        this.documentType.set(detail.documentType);
        this.purchasedAt.set(detail.purchasedAt ? detail.purchasedAt.slice(0, 10) : today());
        this.invoiceDate.set(detail.invoiceDate ? detail.invoiceDate.slice(0, 10) : '');
        this.invoiceNumber.set(detail.invoiceNumber ?? '');
        this.invoiceSerie.set(detail.invoiceSerie ?? '');
        this.invoiceKey.set(detail.invoiceKey ?? '');
        this.cfop.set(String(detail.cfop));
        this.icmsWithheld.set(numberText(detail.icmsWithheld));
        this.icms.set(numberText(detail.icms));
        this.ipi.set(numberText(detail.ipi));
        this.freight.set(numberText(detail.freight));
        this.insurance.set(numberText(detail.insurance));
        this.others.set(numberText(detail.others));
        this.discount.set(numberText(detail.discount));
        this.exemption.set(numberText(detail.exemption));
        this.observation.set(detail.observation ?? '');
        this.rows.set(detail.items.map((item) => toFormRow(item, this.nextRowKey++)));
        this.productOptions.set(
          detail.items
            .filter((item) => item.productId !== null)
            .map((item) => ({
              id: item.productId!,
              code: item.productCode ?? '',
              name: item.productName ?? '',
              relation: item.relation,
              price: 0,
            })),
        );
        this.loadLookups(() => queueMicrotask(() => this.dialog()?.nativeElement.focus()));
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar compras.'
            : 'Não foi possível carregar a compra. Tente novamente.',
        );
      },
    });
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

  protected updateSupplier(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.supplierId.set(event.target.value);
      this.clearFieldError('supplierId');
    }
  }

  protected updateShift(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.shiftId.set(event.target.value);
      this.clearFieldError('shiftId');
    }
  }

  protected updateDocumentType(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.documentType.set(Number(event.target.value));
    }
  }

  protected updatePurchasedAt(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.purchasedAt.set(event.target.value);
      this.clearFieldError('purchasedAt');
    }
  }

  protected updateInvoiceDate(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.invoiceDate.set(event.target.value);
    }
  }

  protected updateInvoiceNumber(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.invoiceNumber.set(event.target.value);
    }
  }

  protected updateInvoiceSerie(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.invoiceSerie.set(event.target.value);
    }
  }

  protected updateInvoiceKey(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.invoiceKey.set(event.target.value);
      this.clearFieldError('invoiceKey');
    }
  }

  protected updateCfop(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.cfop.set(event.target.value);
      this.clearFieldError('cfop');
    }
  }

  protected updateAmount(field: AmountField, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }

    const value = event.target.value;
    this.clearFieldError(field);
    switch (field) {
      case 'icmsWithheld':
        this.icmsWithheld.set(value);
        return;
      case 'icms':
        this.icms.set(value);
        return;
      case 'ipi':
        this.ipi.set(value);
        return;
      case 'freight':
        this.freight.set(value);
        return;
      case 'insurance':
        this.insurance.set(value);
        return;
      case 'others':
        this.others.set(value);
        return;
      case 'discount':
        this.discount.set(value);
        return;
      default:
        this.exemption.set(value);
    }
  }

  protected updateObservation(event: Event): void {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      this.observation.set(event.target.value);
      this.clearFieldError('observation');
    }
  }

  protected updateProductSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.productSearch.set(event.target.value);
    }
  }

  protected searchProducts(event?: Event): void {
    event?.preventDefault();
    this.searchingProducts.set(true);
    this.itemsError.set(null);
    this.directory.searchProducts(this.productSearch()).subscribe({
      next: (options) => {
        this.searchingProducts.set(false);
        this.productOptions.set(options);
        if (options.length === 0) {
          this.itemsError.set('Nenhum produto ativo encontrado para a busca informada.');
        }
      },
      error: (error: unknown) => {
        this.searchingProducts.set(false);
        this.itemsError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar produtos.'
            : 'Não foi possível buscar produtos. Tente novamente.',
        );
      },
    });
  }

  protected addItem(): void {
    if (this.readOnly()) {
      return;
    }

    const stock = this.stocks()[0]?.id ?? '';
    const unit = this.units()[0]?.sigla ?? 'UN';
    this.rows.update((rows) => [
      ...rows,
      {
        key: this.nextRowKey++,
        productId: '',
        productLabel: '',
        description: '',
        unit,
        quantity: '1',
        relation: '',
        unitPrice: '',
        stockId: stock,
        cfop: this.cfop().trim() || String(PURCHASE_DEFAULT_CFOP),
        ean: '',
        ncm: '',
        cest: '',
        newSalePrice: '',
      },
    ]);
    this.itemsError.set(null);
  }

  protected removeItem(row: ItemForm): void {
    this.rows.update((rows) => rows.filter((current) => current.key !== row.key));
    this.itemsError.set(null);
  }

  protected updateRowField(row: ItemForm, field: ItemField, event: Event): void {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLSelectElement)
    ) {
      return;
    }

    const value = target.value;
    this.itemsError.set(null);
    this.rows.update((rows) =>
      rows.map((current) => {
        if (current.key !== row.key) {
          return current;
        }

        if (field !== 'productId') {
          return { ...current, [field]: value };
        }

        const option = this.productOptions().find((candidate) => candidate.id === value);
        return {
          ...current,
          productId: value,
          productLabel: option
            ? `${option.code} — ${option.name}`.trim()
            : value.length > 0
              ? current.productLabel || value
              : '',
          relation:
            option && option.relation > 0
              ? String(option.relation)
              : current.relation,
          description:
            option && current.description.trim().length === 0 ? option.name : current.description,
        };
      }),
    );
  }

  protected productChoices(row: ItemForm): ProductChoice[] {
    const choices: ProductChoice[] = this.productOptions().map((option) => ({
      id: option.id,
      label: `${option.code} — ${option.name}`.trim(),
      relation: option.relation,
    }));
    if (row.productId.length > 0 && !choices.some((choice) => choice.id === row.productId)) {
      choices.unshift({
        id: row.productId,
        label: row.productLabel || row.productId,
        relation: 0,
      });
    }

    if (row.productId.length === 0) {
      choices.unshift({ id: '', label: 'Sem produto vinculado', relation: 0 });
    }

    return choices;
  }

  protected rowCost(row: ItemForm): string {
    const unitPrice = parseDecimal(row.unitPrice);
    if (unitPrice === null) {
      return '—';
    }

    const relation = parseDecimal(row.relation);
    const divisor = relation !== null && relation > 0 ? relation : 1;
    return this.formatPrice(unitPrice / divisor);
  }

  protected rowTotal(row: ItemForm): string {
    const quantity = parseDecimal(row.quantity);
    const unitPrice = parseDecimal(row.unitPrice);
    if (quantity === null || unitPrice === null) {
      return '—';
    }

    return this.formatPrice(quantity * unitPrice);
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.readOnly()) {
      return;
    }

    const request = this.buildRequest();
    if (request === null) {
      return;
    }

    const id = this.purchaseId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null ? this.directory.create(request) : this.directory.update(id, request);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit(id === null);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applyServerError(error);
      },
    });
  }

  private loadLookups(onLoaded: () => void): void {
    this.directory.getLookups().subscribe({
      next: (lookups) => {
        this.suppliers.set(lookups.suppliers);
        this.shifts.set(lookups.shifts);
        this.stocks.set(lookups.stocks);
        this.units.set(lookups.units);
        onLoaded();
      },
      error: (error: unknown) => {
        this.suppliers.set([]);
        this.shifts.set([]);
        this.stocks.set([]);
        this.units.set([]);
        this.formError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar fornecedores, turnos e estoques.'
            : 'Não foi possível carregar fornecedores, turnos e estoques. Tente novamente.',
        );
        onLoaded();
      },
    });
  }

  private readAmount(field: AmountField, value: string, errors: Record<string, string>): number {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return 0;
    }

    const parsed = parseDecimal(trimmed);
    if (parsed === null || parsed < 0) {
      errors[field] = 'Informe um valor igual ou maior que zero.';
      return 0;
    }

    return parsed;
  }

  private readAmounts(errors: Record<string, string>): Record<AmountField, number> {
    return {
      icmsWithheld: this.readAmount('icmsWithheld', this.icmsWithheld(), errors),
      icms: this.readAmount('icms', this.icms(), errors),
      ipi: this.readAmount('ipi', this.ipi(), errors),
      freight: this.readAmount('freight', this.freight(), errors),
      insurance: this.readAmount('insurance', this.insurance(), errors),
      others: this.readAmount('others', this.others(), errors),
      discount: this.readAmount('discount', this.discount(), errors),
      exemption: this.readAmount('exemption', this.exemption(), errors),
    };
  }

  private buildRequest(): PurchaseWriteRequest | null {
    const errors: Record<string, string> = {};
    const supplierId = this.supplierId();
    if (supplierId.length === 0) {
      errors['supplierId'] = 'Selecione o fornecedor.';
    }

    const purchasedAt = this.purchasedAt().trim();
    if (purchasedAt.length === 0) {
      errors['purchasedAt'] = 'Informe a data da compra.';
    }

    const cfop = Number(this.cfop().trim());
    if (!Number.isInteger(cfop) || cfop < 1 || cfop > 9999) {
      errors['cfop'] = 'Informe um CFOP entre 1 e 9999.';
    }

    const amounts = this.readAmounts(errors);

    const observation = this.observation().trim();
    if (observation.length > PURCHASE_OBSERVATION_MAX_LENGTH) {
      errors['observation'] =
        `A observação deve ter no máximo ${PURCHASE_OBSERVATION_MAX_LENGTH} caracteres.`;
    }

    const items: PurchaseItemRequest[] = [];
    let itemsError: string | null = null;
    const rows = this.rows();
    if (rows.length === 0) {
      itemsError = 'Inclua ao menos um item na compra.';
    }

    for (const row of rows) {
      if (itemsError !== null) {
        break;
      }

      const description = row.description.trim();
      if (description.length === 0) {
        itemsError = 'Informe a descrição de todos os itens.';
        break;
      }

      if (description.length > PURCHASE_DESCRIPTION_MAX_LENGTH) {
        itemsError = `A descrição do item deve ter no máximo ${PURCHASE_DESCRIPTION_MAX_LENGTH} caracteres.`;
        break;
      }

      const unit = row.unit.trim().toUpperCase();
      if (unit.length === 0 || unit.length > PURCHASE_UNIT_MAX_LENGTH) {
        itemsError = `Informe a unidade do item (até ${PURCHASE_UNIT_MAX_LENGTH} caracteres).`;
        break;
      }

      const quantity = parseDecimal(row.quantity);
      if (quantity === null || quantity <= 0) {
        itemsError = `Informe a quantidade de ${description}.`;
        break;
      }

      const unitPrice = parseDecimal(row.unitPrice);
      if (unitPrice === null || unitPrice <= 0) {
        itemsError = `Informe o valor unitário de ${description}.`;
        break;
      }

      const relationText = row.relation.trim();
      const relation = relationText.length === 0 ? null : parseDecimal(relationText);
      if (relationText.length > 0 && (relation === null || relation < 0)) {
        itemsError = `Informe uma relação de compra válida para ${description}.`;
        break;
      }

      const newSalePriceText = row.newSalePrice.trim();
      const newSalePrice =
        newSalePriceText.length === 0 ? null : parseDecimal(newSalePriceText);
      if (newSalePriceText.length > 0 && (newSalePrice === null || newSalePrice < 0)) {
        itemsError = `Informe um novo preço de venda válido para ${description}.`;
        break;
      }

      const itemCfopText = row.cfop.trim();
      const itemCfop = itemCfopText.length === 0 ? cfop : Number(itemCfopText);
      if (!Number.isInteger(itemCfop) || itemCfop < 1 || itemCfop > 9999) {
        itemsError = `Informe um CFOP entre 1 e 9999 para ${description}.`;
        break;
      }

      items.push({
        productId: row.productId.length > 0 ? row.productId : null,
        description,
        unit,
        quantity,
        relation,
        unitPrice,
        stockId: row.stockId.length > 0 ? row.stockId : null,
        cfop: itemCfop,
        ean: row.ean.trim().length > 0 ? row.ean.trim() : null,
        ncm: row.ncm.trim().length > 0 ? row.ncm.trim() : null,
        cest: row.cest.trim().length > 0 ? row.cest.trim() : null,
        newSalePrice,
      });
    }

    this.fieldErrors.set(errors);
    this.itemsError.set(itemsError);
    if (Object.keys(errors).length > 0 || itemsError !== null) {
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    const invoiceDate = this.invoiceDate().trim();
    const invoiceNumber = this.invoiceNumber().trim();
    const invoiceSerie = this.invoiceSerie().trim();
    const invoiceKey = this.invoiceKey().trim();
    return {
      supplierId,
      shiftId: this.shiftId().length > 0 ? this.shiftId() : null,
      documentType: this.documentType(),
      purchasedAt,
      invoiceDate: invoiceDate.length > 0 ? invoiceDate : null,
      invoiceNumber: invoiceNumber.length > 0 ? invoiceNumber : null,
      invoiceSerie: invoiceSerie.length > 0 ? invoiceSerie : null,
      invoiceKey: invoiceKey.length > 0 ? invoiceKey : null,
      cfop,
      icmsWithheld: amounts.icmsWithheld,
      icms: amounts.icms,
      ipi: amounts.ipi,
      freight: amounts.freight,
      insurance: amounts.insurance,
      others: amounts.others,
      discount: amounts.discount,
      exemption: amounts.exemption,
      observation: observation.length > 0 ? observation : null,
      items,
    };
  }

  private clearFieldError(field: string): void {
    const current = this.fieldErrors();
    if (!current[field]) {
      return;
    }

    const next = { ...current };
    delete next[field];
    this.fieldErrors.set(next);
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const fieldErrors = body?.errors ?? {};
        if (fieldErrors['supplierId']) {
          this.fieldErrors.set({ supplierId: 'Fornecedor não encontrado.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (fieldErrors['shiftId']) {
          this.fieldErrors.set({ shiftId: 'Turno não encontrado para esta empresa.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (fieldErrors['invoiceKey']) {
          this.fieldErrors.set({
            invoiceKey: 'A chave de acesso já foi utilizada em outra compra.',
          });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (fieldErrors['items']) {
          this.itemsError.set(
            'Verifique os itens: produtos e estoques devem estar ativos na empresa, com descrição, unidade, quantidade e valor unitário.',
          );
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 401) {
        this.formError.set('Sessão expirada. Entre novamente para salvar.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para salvar compras.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Compra não encontrada.');
        return;
      }

      if (error.status === 409) {
        if (body?.error === 'PURCHASE_NOT_OPEN') {
          this.formError.set('Somente compras com status ABERTA podem ser modificadas.');
          return;
        }

        if (body?.error === 'PURCHASE_IMPORTED') {
          this.formError.set('Compras importadas por XML não podem ser alteradas.');
          return;
        }

        this.formError.set('Não foi possível salvar a compra: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a compra. Tente novamente.');
  }
}
