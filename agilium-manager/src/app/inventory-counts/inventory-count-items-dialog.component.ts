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
import { AuthService } from '../auth.service';
import {
  INVENTORY_COUNT_ADD_ITEMS_TAG,
  INVENTORY_COUNT_ADD_STOCK_ITEMS_TAG,
  INVENTORY_COUNT_ANALYSIS_MANUAL,
  INVENTORY_COUNT_ITEM_PAGE_SIZE,
  INVENTORY_COUNT_MAX_ANALYZED_QUANTITY,
  INVENTORY_COUNT_REMOVE_ITEMS_TAG,
  INVENTORY_COUNT_STATUS_IN_PROGRESS,
  INVENTORY_COUNT_STATUS_OPEN,
  INVENTORY_COUNT_UPDATE_TAG,
  InventoryCountGroupOption,
  InventoryCountItem,
  InventoryCountProductOption,
  inventoryCountBalanceLabel,
} from './inventory-count.models';
import { InventoryCountService } from './inventory-count.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

interface ItemPageState {
  items: InventoryCountItem[];
  state: DialogState;
  page: number;
  totalCount: number;
}

const initialPage: ItemPageState = { items: [], state: 'loading', page: 1, totalCount: 0 };

@Component({
  selector: 'app-inventory-count-items-dialog',
  templateUrl: './inventory-count-items-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './inventory-count-items-dialog.component.scss'],
})
export class InventoryCountItemsDialogComponent implements OnInit {
  private readonly service = inject(InventoryCountService);
  private readonly auth = inject(AuthService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly countId = input.required<string>();
  readonly countLabel = input<string>('');
  readonly countStatus = input<number>(INVENTORY_COUNT_STATUS_OPEN);
  readonly analysisType = input<number>(INVENTORY_COUNT_ANALYSIS_MANUAL);
  readonly cancelled = output<void>();
  readonly changed = output<void>();

  protected readonly pageSize = INVENTORY_COUNT_ITEM_PAGE_SIZE;
  protected readonly pageState = signal<ItemPageState>(initialPage);
  protected readonly searchText = signal('');
  protected readonly drafts = signal<Record<string, string>>({});
  protected readonly busyId = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);

  protected readonly showAdd = signal(false);
  protected readonly addSearch = signal('');
  protected readonly addGroupId = signal('');
  protected readonly groups = signal<InventoryCountGroupOption[]>([]);
  protected readonly options = signal<InventoryCountProductOption[]>([]);
  protected readonly optionsState = signal<DialogState>('loading');
  protected readonly selected = signal<ReadonlySet<string>>(new Set<string>());

  protected readonly canAdd = computed(() => this.hasTag(INVENTORY_COUNT_ADD_ITEMS_TAG));
  protected readonly canRemove = computed(() => this.hasTag(INVENTORY_COUNT_REMOVE_ITEMS_TAG));
  protected readonly canAddStock = computed(() => this.hasTag(INVENTORY_COUNT_ADD_STOCK_ITEMS_TAG));
  protected readonly canAnalyze = computed(() => this.hasTag(INVENTORY_COUNT_UPDATE_TAG));
  protected readonly editable = computed(
    () =>
      this.countStatus() === INVENTORY_COUNT_STATUS_IN_PROGRESS
      && this.analysisType() === INVENTORY_COUNT_ANALYSIS_MANUAL
      && this.canAnalyze(),
  );
  protected readonly canManageItems = computed(
    () =>
      this.countStatus() === INVENTORY_COUNT_STATUS_OPEN
      || this.countStatus() === INVENTORY_COUNT_STATUS_IN_PROGRESS,
  );
  protected readonly selectedCount = computed(() => this.selected().size);

  protected readonly balanceLabel = inventoryCountBalanceLabel;

  ngOnInit(): void {
    this.loadItems(1);
    if (this.canAdd()) {
      this.service.getLookups().subscribe({
        next: (lookups) => this.groups.set(lookups.groups),
        error: () => this.groups.set([]),
      });
    }

    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.busyId()) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.busyId()) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected pageCount(): number {
    return Math.max(1, Math.ceil(this.pageState().totalCount / this.pageSize));
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.loadItems(1);
  }

  protected previousPage(): void {
    if (this.pageState().page > 1) {
      this.loadItems(this.pageState().page - 1);
    }
  }

  protected nextPage(): void {
    if (this.pageState().page < this.pageCount()) {
      this.loadItems(this.pageState().page + 1);
    }
  }

  protected retry(): void {
    this.loadItems(this.pageState().page);
  }

  protected draftValue(item: InventoryCountItem): string {
    const draft = this.drafts()[item.id];
    if (draft !== undefined) {
      return draft;
    }

    return item.analyzedQuantity === null ? '' : String(item.analyzedQuantity);
  }

  protected updateDraft(itemId: string, event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.drafts.update((current) => ({ ...current, [itemId]: input.value }));
    }
  }

  protected saveItem(item: InventoryCountItem): void {
    const raw = this.draftValue(item).trim().replace(',', '.');
    const quantity = raw.length === 0 ? Number.NaN : Number(raw);
    if (
      !Number.isFinite(quantity)
      || quantity < 0
      || quantity > INVENTORY_COUNT_MAX_ANALYZED_QUANTITY
    ) {
      this.actionError.set('Informe uma quantidade apurada válida (entre 0 e 9.999.999,999).');
      return;
    }

    this.startAction(item.id);
    this.service.updateItem(this.countId(), item.id, quantity).subscribe({
      next: () => {
        this.busyId.set(null);
        this.clearDraft(item.id);
        this.actionMessage('Análise do item gravada com sucesso.');
        this.changed.emit();
        this.loadItems(this.pageState().page);
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.describeError(error, 'Não foi possível gravar a análise do item.'));
      },
    });
  }

  protected removeItem(item: InventoryCountItem): void {
    if (!window.confirm(`Deseja excluir o item ${item.productName} do inventário?`)) {
      return;
    }

    this.startAction(item.id);
    this.service.removeItem(this.countId(), item.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.clearDraft(item.id);
        this.actionMessage('Item excluído do inventário com sucesso.');
        this.changed.emit();
        const targetPage =
          this.pageState().items.length === 1 && this.pageState().page > 1
            ? this.pageState().page - 1
            : this.pageState().page;
        this.loadItems(targetPage);
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.describeError(error, 'Não foi possível excluir o item do inventário.'));
      },
    });
  }

  protected refreshStock(): void {
    if (!window.confirm('Atualizar a quantidade em estoque dos itens deste inventário?')) {
      return;
    }

    this.startAction('refresh');
    this.service.refreshStock(this.countId()).subscribe({
      next: () => {
        this.busyId.set(null);
        this.actionMessage('Quantidades em estoque atualizadas.');
        this.changed.emit();
        this.loadItems(this.pageState().page);
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.describeError(error, 'Não foi possível atualizar as quantidades em estoque.'));
      },
    });
  }

  protected addFromStock(): void {
    if (!window.confirm('Incluir todos os produtos do estoque no inventário?')) {
      return;
    }

    this.startAction('from-stock');
    this.service.addStockItems(this.countId()).subscribe({
      next: (result) => {
        this.busyId.set(null);
        const added = result.count ?? 0;
        this.actionMessage(
          added === 0
            ? 'Nenhum item novo incluído: todos os produtos do estoque já estão no inventário.'
            : added === 1
              ? '1 produto do estoque incluído no inventário.'
              : `${added} produtos do estoque incluídos no inventário.`,
        );
        this.changed.emit();
        this.loadItems(1);
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.describeError(error, 'Não foi possível incluir os produtos do estoque.'));
      },
    });
  }

  protected toggleAdd(): void {
    if (this.showAdd()) {
      this.showAdd.set(false);
      return;
    }

    this.showAdd.set(true);
    this.addSearch.set('');
    this.addGroupId.set('');
    this.selected.set(new Set<string>());
    this.loadOptions();
  }

  protected updateAddSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.addSearch.set(input.value);
    }
  }

  protected submitAddSearch(event: Event): void {
    event.preventDefault();
    this.loadOptions();
  }

  protected updateAddGroup(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.addGroupId.set(select.value);
      this.loadOptions();
    }
  }

  protected toggleProduct(productId: string): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }

      return next;
    });
  }

  protected isSelected(productId: string): boolean {
    return this.selected().has(productId);
  }

  protected addSelected(): void {
    const productIds = [...this.selected()];
    if (productIds.length === 0) {
      this.actionError.set('Selecione ao menos um produto para incluir.');
      return;
    }

    this.startAction('add');
    this.service.addItems(this.countId(), productIds).subscribe({
      next: (result) => {
        this.busyId.set(null);
        const added = result.count ?? 0;
        this.actionMessage(
          added === 0
            ? 'Nenhum item novo incluído: os produtos selecionados já estão no inventário.'
            : added === 1
              ? '1 produto incluído no inventário.'
              : `${added} produtos incluídos no inventário.`,
        );
        this.selected.set(new Set<string>());
        this.showAdd.set(false);
        this.changed.emit();
        this.loadItems(1);
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.describeError(error, 'Não foi possível incluir os produtos selecionados.'));
      },
    });
  }

  protected formatQuantity(value: number | null): string {
    if (value === null) {
      return '—';
    }

    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  protected formatPrice(value: number | null): string {
    if (value === null) {
      return '—';
    }

    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  private actionMessage(text: string): void {
    this.actionError.set(null);
    this.message.set(text);
  }

  private startAction(id: string): void {
    this.busyId.set(id);
    this.message.set(null);
    this.actionError.set(null);
  }

  private clearDraft(itemId: string): void {
    const current = { ...this.drafts() };
    delete current[itemId];
    this.drafts.set(current);
  }

  private loadItems(page: number): void {
    this.pageState.update((current) => ({ ...current, state: 'loading', page }));
    this.service.getItems(this.countId(), this.searchText(), page, this.pageSize).subscribe({
      next: (result) => {
        this.pageState.set({
          items: result.items,
          page: result.page,
          totalCount: result.totalCount,
          state: result.items.length === 0 ? 'empty' : 'ready',
        });
      },
      error: (error: unknown) => {
        const state: DialogState =
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
        this.pageState.update((current) => ({ ...current, state }));
      },
    });
  }

  private loadOptions(): void {
    const groupId = this.addGroupId();
    this.optionsState.set('loading');
    this.service
      .getProductOptions(this.countId(), this.addSearch(), groupId.length > 0 ? groupId : null)
      .subscribe({
        next: (options) => {
          this.options.set(options);
          this.optionsState.set(options.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          const state: DialogState =
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
          this.optionsState.set(state);
        },
      });
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para esta operação.';
      }

      if (error.status === 404) {
        return code === 'INVENTORY_COUNT_ITEM_NOT_FOUND'
          ? 'Item não encontrado.'
          : 'Inventário não encontrado.';
      }

      if (error.status === 400) {
        if (code === 'INVENTORY_COUNT_PRODUCT_NOT_FOUND') {
          return 'Um ou mais produtos selecionados não foram encontrados.';
        }

        if (code === 'INVENTORY_COUNT_STOCK_NOT_FOUND') {
          return 'Estoque do inventário não encontrado.';
        }

        return 'Verifique os dados informados.';
      }

      if (error.status === 409) {
        switch (code) {
          case 'INVENTORY_COUNT_NOT_EDITABLE':
            return 'O inventário não permite itens na situação atual.';
          case 'INVENTORY_COUNT_NOT_OPEN':
            return 'Somente inventários abertos podem ser iniciados.';
          case 'INVENTORY_COUNT_NOT_IN_PROGRESS':
            return 'Somente inventários em execução podem ser concluídos.';
          case 'INVENTORY_COUNT_PENDING_ITEMS':
            return 'Inventário não pode ser concluído, pois ainda existem itens que não foram inventariados!';
          case 'INVENTORY_COUNT_BLOCKED_PRODUCT':
            return 'Não é possível lançar perda/sobra de produtos COMBO ou COMPOSTO.';
          default:
            return 'Não foi possível concluir a operação: registro em uso ou conflitante.';
        }
      }
    }

    return fallback;
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}
