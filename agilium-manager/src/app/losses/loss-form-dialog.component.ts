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
import { forkJoin } from 'rxjs';
import {
  LOSS_MOVEMENTS,
  LOSS_OBSERVATION_MAX_LENGTH,
  LOSS_PRODUCT_OPTION_LIMIT,
  LOSS_QUANTITY_MAX,
  LOSS_REASONS,
  LossDetail,
  LossProductOption,
  LossStockOption,
  LossWriteRequest,
} from './loss.models';
import { LossService } from './loss.service';

interface LossFormState {
  movement: string;
  reason: string;
  stockId: string;
  productId: string;
  quantity: string;
  observation: string;
}

function emptyForm(): LossFormState {
  return {
    movement: '1',
    reason: '1',
    stockId: '',
    productId: '',
    quantity: '',
    observation: '',
  };
}

const knownServerFields = new Set([
  'stockId',
  'productId',
  'movement',
  'reason',
  'quantity',
  'observation',
]);

@Component({
  selector: 'app-loss-form-dialog',
  templateUrl: './loss-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './loss-form-dialog.component.scss'],
})
export class LossFormDialogComponent implements OnInit {
  private readonly service = inject(LossService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly lossId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<LossFormState>(emptyForm());
  protected readonly stocks = signal<LossStockOption[]>([]);
  protected readonly products = signal<LossProductOption[]>([]);
  protected readonly productSearch = signal('');
  protected readonly searchingProducts = signal(false);
  protected readonly detail = signal<LossDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly movements = LOSS_MOVEMENTS;
  protected readonly reasons = LOSS_REASONS;
  protected readonly observationMaxLength = LOSS_OBSERVATION_MAX_LENGTH;
  protected readonly productOptionLimit = LOSS_PRODUCT_OPTION_LIMIT;

  protected readonly isEdit = () => this.lossId() !== null;
  protected readonly selectedProduct = computed(() => {
    const productId = this.form().productId;
    return this.products().find((product) => product.productId === productId) ?? null;
  });
  protected readonly unit = computed(
    () => this.selectedProduct()?.unit ?? this.detail()?.unit ?? '—',
  );

  ngOnInit(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const id = this.lossId();

    forkJoin({
      lookups: this.service.getLookups(),
      products: this.service.searchProducts(''),
    }).subscribe({
      next: ({ lookups, products }) => {
        this.stocks.set(lookups.stocks);
        this.products.set(products);
        this.form.update((current) => ({
          ...current,
          stockId: current.stockId || lookups.stocks[0]?.stockId || '',
        }));

        if (id === null) {
          this.loading.set(false);
          queueMicrotask(() => this.dialog()?.nativeElement.focus());
          return;
        }

        this.loadDetail(id);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(this.loadErrorMessage(error));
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

  protected updateField(field: keyof LossFormState, event: Event): void {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    ) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }
    this.clearFieldError(field);
  }

  protected updateProductSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.productSearch.set(input.value);
    }
  }

  protected submitProductSearch(event: Event): void {
    event.preventDefault();
    this.searchProducts();
  }

  protected searchProducts(): void {
    this.searchingProducts.set(true);
    const selected = this.selectedProduct();
    this.service.searchProducts(this.productSearch()).subscribe({
      next: (products) => {
        this.searchingProducts.set(false);
        const keepSelected =
          selected !== null && !products.some((product) => product.productId === selected.productId);
        this.products.set(keepSelected && selected ? [selected, ...products] : products);
      },
      error: () => {
        this.searchingProducts.set(false);
        this.formError.set('Não foi possível buscar os produtos. Tente novamente.');
      },
    });
  }

  protected productLabel(product: LossProductOption): string {
    const code = product.code.length > 0 ? `${product.code} — ` : '';
    const unit = product.unit ? ` (${product.unit})` : '';
    return `${code}${product.name}${unit}`;
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.lossId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null ? this.service.create(payload) : this.service.update(id, payload);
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

  private loadDetail(id: string): void {
    this.service.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.detail.set(detail);
        this.form.set({
          movement: String(detail.movement),
          reason: String(detail.reason),
          stockId: detail.stockId ?? '',
          productId: detail.productId ?? '',
          quantity: String(detail.quantity),
          observation: detail.observation ?? '',
        });
        if (
          detail.productId &&
          !this.products().some((product) => product.productId === detail.productId)
        ) {
          this.products.update((list) => [
            {
              productId: detail.productId as string,
              code: '',
              name: detail.productName ?? '',
              unit: detail.unit,
            },
            ...list,
          ]);
        }
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(this.loadErrorMessage(error));
      },
    });
  }

  private buildRequest(): LossWriteRequest | null {
    const current = this.form();
    const errors: Record<string, string> = {};

    if (!this.movements.some((item) => String(item.value) === current.movement)) {
      errors['movement'] = 'Movimento inválido.';
    }

    if (!this.reasons.some((item) => String(item.value) === current.reason)) {
      errors['reason'] = 'Motivo inválido.';
    }

    if (current.stockId.trim().length === 0) {
      errors['stockId'] = 'Informe o estoque do lançamento.';
    }

    if (current.productId.trim().length === 0) {
      errors['productId'] = 'Informe o produto do lançamento.';
    }

    let quantity = 0;
    const rawQuantity = current.quantity.trim().replace(',', '.');
    if (rawQuantity.length === 0) {
      errors['quantity'] = 'Informe a quantidade do lançamento.';
    } else {
      const parsed = Number(rawQuantity);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        errors['quantity'] = 'A quantidade deve ser maior que zero.';
      } else if (parsed > LOSS_QUANTITY_MAX) {
        errors['quantity'] = 'A quantidade deve ser no máximo 9.999.999,999.';
      } else {
        quantity = Math.round(parsed * 1000) / 1000;
        if (quantity <= 0) {
          errors['quantity'] = 'A quantidade deve ser maior que zero.';
        }
      }
    }

    const observation = current.observation.trim();
    if (observation.length > LOSS_OBSERVATION_MAX_LENGTH) {
      errors['observation'] =
        `As observações devem ter no máximo ${LOSS_OBSERVATION_MAX_LENGTH} caracteres.`;
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      stockId: current.stockId,
      productId: current.productId,
      movement: Number(current.movement),
      reason: Number(current.reason),
      quantity,
      observation: observation.length > 0 ? observation : null,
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
    if (Object.keys(next).length === 0) {
      this.formError.set(null);
    }
  }

  private loadErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para consultar perdas e sobras.';
      }

      if (error.status === 404) {
        return 'Lançamento não encontrado.';
      }
    }

    return 'Não foi possível carregar o lançamento. Tente novamente.';
  }

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) {
        const body = error.error as
          | { error?: string; errors?: Record<string, string[]> }
          | null;
        if (body?.error === 'LOSS_STOCK_NOT_FOUND') {
          this.fieldErrors.set({ stockId: 'Estoque não encontrado nesta empresa.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (body?.error === 'LOSS_PRODUCT_NOT_FOUND') {
          this.fieldErrors.set({ productId: 'Produto não encontrado nesta empresa.' });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (body?.errors) {
          const fieldErrors: Record<string, string> = {};
          for (const key of Object.keys(body.errors)) {
            if (knownServerFields.has(key)) {
              fieldErrors[key] = 'Valor inválido.';
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            return;
          }
        }

        this.formError.set('Verifique os dados informados.');
        return;
      }

      if (error.status === 401) {
        this.formError.set('Sessão expirada. Entre novamente para salvar.');
        return;
      }

      if (error.status === 403) {
        this.formError.set('Sem permissão para salvar lançamentos.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Lançamento não encontrado.');
        return;
      }

      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        switch (code) {
          case 'LOSS_BLOCKED_PRODUCT':
            this.formError.set(
              'Não é possível realizar lançamento de perdas de produtos da categoria COMBO ou COMPOSTO.',
            );
            return;
          case 'LOSS_NOT_EDITABLE':
            this.formError.set(
              'Somente o motivo e as observações podem ser alterados em um lançamento já efetivado.',
            );
            return;
          default:
            this.formError.set(
              'Não foi possível salvar o lançamento: registro em uso ou duplicado.',
            );
            return;
        }
      }
    }

    this.formError.set('Não foi possível salvar o lançamento. Tente novamente.');
  }
}
