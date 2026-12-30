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
  RETURN_OBSERVATION_MAX_LENGTH,
  ReturnItemRequest,
  ReturnReason,
  ReturnSaleItem,
  ReturnSaleOption,
  ReturnWriteRequest,
  returnSaleItemStatusLabel,
} from './return-directory.models';
import { ReturnDirectoryService } from './return-directory.service';

interface SaleItemForm {
  saleItemId: string;
  sequence: number;
  productCode: string;
  productName: string;
  soldQuantity: number;
  soldTotal: number;
  status: number;
  selected: boolean;
  quantity: string;
  value: string;
}

function toFormRow(item: ReturnSaleItem): SaleItemForm {
  return {
    saleItemId: item.saleItemId,
    sequence: item.sequence,
    productCode: item.productCode,
    productName: item.productName,
    soldQuantity: item.soldQuantity,
    soldTotal: item.soldTotal,
    status: item.status,
    selected: item.selected && item.status === 1,
    quantity: item.selected ? String(item.returnedQuantity) : '',
    value: item.selected ? String(item.returnedValue) : '',
  };
}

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

@Component({
  selector: 'app-return-form-dialog',
  templateUrl: './return-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './return-form-dialog.component.scss'],
})
export class ReturnFormDialogComponent implements OnInit {
  private readonly directory = inject(ReturnDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly returnId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly loading = signal(false);
  protected readonly loadingSaleItems = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly itemsError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly reasons = signal<ReturnReason[]>([]);
  protected readonly sales = signal<ReturnSaleOption[]>([]);
  protected readonly saleDate = signal(today());
  protected readonly saleId = signal('');
  protected readonly clientName = signal<string | null>(null);
  protected readonly reasonId = signal('');
  protected readonly observation = signal('');
  protected readonly rows = signal<SaleItemForm[]>([]);

  protected readonly isEdit = () => this.returnId() !== null;
  protected readonly itemStatusLabel = returnSaleItemStatusLabel;
  protected readonly observationMaxLength = RETURN_OBSERVATION_MAX_LENGTH;

  protected readonly total = computed(() =>
    this.rows()
      .filter((row) => row.selected)
      .reduce((sum, row) => sum + (parseDecimal(row.value) ?? 0), 0),
  );

  ngOnInit(): void {
    const id = this.returnId();
    if (id === null) {
      this.loadLookups(this.saleDate());
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        const date = detail.saleAt ? detail.saleAt.slice(0, 10) : today();
        this.saleDate.set(date);
        this.saleId.set(detail.saleId ?? '');
        this.clientName.set(detail.clientName);
        this.reasonId.set(detail.reasonId ?? '');
        this.observation.set(detail.observation ?? '');
        this.rows.set(detail.saleItems.map(toFormRow));
        this.loadLookups(date);
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar devoluções.'
            : 'Não foi possível carregar a devolução. Tente novamente.',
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

  protected updateReason(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.reasonId.set(event.target.value);
      this.clearFieldError('reasonId');
    }
  }

  protected updateObservation(event: Event): void {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      this.observation.set(event.target.value);
      this.clearFieldError('observation');
    }
  }

  protected updateSaleDate(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }

    const date = event.target.value;
    this.saleDate.set(date);
    this.loadLookups(date);
  }

  protected updateSale(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }

    const saleId = event.target.value;
    this.saleId.set(saleId);
    this.clearFieldError('saleId');
    this.itemsError.set(null);
    const option = this.sales().find((sale) => sale.id === saleId) ?? null;
    this.clientName.set(option?.clientName ?? null);

    if (saleId.length === 0) {
      this.rows.set([]);
      return;
    }

    this.loadSaleItems(saleId);
  }

  protected toggleRow(row: SaleItemForm, event: Event): void {
    if (!(event.target instanceof HTMLInputElement) || row.status !== 1) {
      return;
    }

    const selected = event.target.checked;
    this.rows.update((rows) =>
      rows.map((current) =>
        current.saleItemId === row.saleItemId
          ? {
              ...current,
              selected,
              quantity: selected ? String(current.soldQuantity) : '',
              value: selected ? String(current.soldTotal) : '',
            }
          : current,
      ),
    );
    this.itemsError.set(null);
  }

  protected updateRowQuantity(row: SaleItemForm, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      const value = event.target.value;
      this.rows.update((rows) =>
        rows.map((current) =>
          current.saleItemId === row.saleItemId ? { ...current, quantity: value } : current,
        ),
      );
      this.itemsError.set(null);
    }
  }

  protected updateRowValue(row: SaleItemForm, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      const value = event.target.value;
      this.rows.update((rows) =>
        rows.map((current) =>
          current.saleItemId === row.saleItemId ? { ...current, value } : current,
        ),
      );
      this.itemsError.set(null);
    }
  }

  protected fieldError(field: string): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected saleOptionLabel(sale: ReturnSaleOption): string {
    const number = sale.number ?? '—';
    const cashier = sale.cashierNumber ?? '—';
    return `Caixa ${cashier} · Venda ${number} · ${this.formatPrice(sale.total)}`;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const request = this.buildRequest();
    if (request === null) {
      return;
    }

    const id = this.returnId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ = id === null ? this.directory.create(request) : this.directory.update(id, request);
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

  private loadLookups(date: string): void {
    this.directory.getLookups(date.length > 0 ? date : null).subscribe({
      next: (lookups) => {
        this.reasons.set(lookups.reasons);
        this.sales.set(lookups.sales);
        const selected = this.saleId();
        if (selected.length > 0 && !lookups.sales.some((sale) => sale.id === selected)) {
          this.saleId.set('');
          this.rows.set([]);
          this.clientName.set(null);
        }
      },
      error: (error: unknown) => {
        this.reasons.set([]);
        this.sales.set([]);
        this.formError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar os motivos e vendas.'
            : 'Não foi possível carregar os motivos e vendas. Tente novamente.',
        );
      },
    });
  }

  private loadSaleItems(saleId: string): void {
    this.loadingSaleItems.set(true);
    this.itemsError.set(null);
    this.directory.getSaleItems(saleId).subscribe({
      next: (result) => {
        this.loadingSaleItems.set(false);
        this.clientName.set(result.sale.clientName);
        this.rows.set(result.items.map(toFormRow));
      },
      error: (error: unknown) => {
        this.loadingSaleItems.set(false);
        this.rows.set([]);
        this.itemsError.set(
          error instanceof HttpErrorResponse && error.status === 404
            ? 'Venda não encontrada ou inativa para esta empresa.'
            : 'Não foi possível carregar os itens da venda. Tente novamente.',
        );
      },
    });
  }

  private buildRequest(): ReturnWriteRequest | null {
    const errors: Record<string, string> = {};
    const reasonId = this.reasonId();
    const saleId = this.saleId();

    if (reasonId.length === 0) {
      errors['reasonId'] = 'Selecione o motivo da devolução.';
    }

    if (saleId.length === 0) {
      errors['saleId'] = 'Selecione a venda.';
    }

    const observation = this.observation().trim();
    if (observation.length > RETURN_OBSERVATION_MAX_LENGTH) {
      errors['observation'] =
        `A observação deve ter no máximo ${RETURN_OBSERVATION_MAX_LENGTH} caracteres.`;
    }

    this.fieldErrors.set(errors);

    const items: ReturnItemRequest[] = [];
    let itemsError: string | null = null;
    for (const row of this.rows()) {
      if (!row.selected || itemsError !== null) {
        continue;
      }

      const quantity = parseDecimal(row.quantity);
      if (quantity === null || quantity <= 0) {
        itemsError = `Informe a quantidade devolvida de ${row.productName}.`;
        continue;
      }

      if (quantity > row.soldQuantity) {
        itemsError = `A quantidade devolvida de ${row.productName} não pode ser maior que a vendida (${row.soldQuantity}).`;
        continue;
      }

      const value = parseDecimal(row.value);
      if (value === null || value < 0) {
        itemsError = `Informe um valor devolvido válido para ${row.productName}.`;
        continue;
      }

      items.push({ saleItemId: row.saleItemId, quantity, value });
    }

    if (itemsError === null && items.length === 0) {
      itemsError = 'Selecione ao menos um item da venda.';
    }

    this.itemsError.set(itemsError);
    if (Object.keys(errors).length > 0 || itemsError !== null) {
      this.formError.set('Corrija os campos destacados.');
      return null;
    }

    return {
      saleId,
      reasonId,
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
        if (fieldErrors['reasonId']) {
          this.fieldErrors.set({
            reasonId: 'Motivo inválido para esta empresa.',
          });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (fieldErrors['saleId']) {
          this.fieldErrors.set({
            saleId: 'Venda não encontrada ou inativa para esta empresa.',
          });
          this.formError.set('Corrija os campos destacados.');
          return;
        }

        if (fieldErrors['items']) {
          this.itemsError.set(
            'Verifique os itens: a quantidade devolvida deve ser maior que zero e no máximo a vendida.',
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
        this.formError.set('Sem permissão para salvar devoluções.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Devolução não encontrada.');
        return;
      }

      if (error.status === 409) {
        if (body?.error === 'RETURN_NOT_OPEN') {
          this.formError.set('Somente devoluções com status ABERTA podem ser modificadas.');
          return;
        }

        if (body?.error === 'RETURN_ITEM_NOT_ACTIVE') {
          this.itemsError.set('Um dos itens selecionados já foi devolvido em outra devolução.');
          return;
        }

        this.formError.set('Não foi possível salvar a devolução: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar a devolução. Tente novamente.');
  }
}
