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
  PURCHASE_MANIFEST_ACCEPTED,
  PURCHASE_MANIFEST_REJECTED,
  PURCHASE_MANIFEST_TAG,
  PURCHASE_PRODUCT_STATUS_PENDING,
  PurchaseFiscalInfo,
  PurchaseItemDetail,
  PurchaseRecordKind,
  purchaseManifestStatusLabel,
} from './purchase-directory.models';
import { PurchaseDirectoryService } from './purchase-directory.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'app-purchase-records-dialog',
  templateUrl: './purchase-records-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './purchase-records-dialog.component.scss'],
})
export class PurchaseRecordsDialogComponent implements OnInit {
  private readonly directory = inject(PurchaseDirectoryService);
  private readonly auth = inject(AuthService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly loadedTabs = new Set<PurchaseRecordKind>();

  readonly purchaseId = input.required<string>();
  readonly purchaseLabel = input<string>('');
  readonly cancelled = output<void>();

  protected readonly activeTab = signal<PurchaseRecordKind>('items');
  protected readonly itemsState = signal<DialogState>('loading');
  protected readonly fiscalState = signal<DialogState>('loading');
  protected readonly items = signal<PurchaseItemDetail[]>([]);
  protected readonly fiscal = signal<PurchaseFiscalInfo | null>(null);
  protected readonly manifestBusy = signal(false);
  protected readonly manifestMessage = signal<string | null>(null);
  protected readonly manifestError = signal<string | null>(null);
  protected readonly canManifest = computed(
    () => this.auth.currentUser()?.permissions?.includes(PURCHASE_MANIFEST_TAG) ?? false,
  );

  protected readonly manifestStatusLabel = purchaseManifestStatusLabel;
  protected readonly pendingProductStatus = PURCHASE_PRODUCT_STATUS_PENDING;
  protected readonly acceptedStatus = PURCHASE_MANIFEST_ACCEPTED;
  protected readonly rejectedStatus = PURCHASE_MANIFEST_REJECTED;

  ngOnInit(): void {
    this.load('items');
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

  protected selectTab(tab: PurchaseRecordKind): void {
    this.activeTab.set(tab);
    this.load(tab);
  }

  protected retry(): void {
    this.load(this.activeTab(), true);
  }

  protected manifest(status: number): void {
    if (this.manifestBusy()) {
      return;
    }

    const label = status === PURCHASE_MANIFEST_ACCEPTED ? 'aceite' : 'sem aceite';
    if (!window.confirm(`Confirma a manifestação de ${label} da NFe desta compra?`)) {
      return;
    }

    this.manifestMessage.set(null);
    this.manifestError.set(null);
    this.manifestBusy.set(true);
    this.directory.manifest(this.purchaseId(), status).subscribe({
      next: () => {
        this.manifestBusy.set(false);
        this.manifestMessage.set(`NFe manifestada com ${label}.`);
        this.load('fiscal', true);
      },
      error: (error: unknown) => {
        this.manifestBusy.set(false);
        this.manifestError.set(this.manifestErrorMessage(error));
      },
    });
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR');
  }

  private load(tab: PurchaseRecordKind, force = false): void {
    if (!force && this.loadedTabs.has(tab)) {
      return;
    }

    const purchaseId = this.purchaseId();
    switch (tab) {
      case 'items':
        this.itemsState.set('loading');
        this.directory.getItems(purchaseId).subscribe({
          next: (rows) => {
            this.loadedTabs.add('items');
            this.items.set(rows);
            this.itemsState.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.itemsState.set(this.failState(error)),
        });
        return;
      default:
        this.fiscalState.set('loading');
        this.directory.getFiscal(purchaseId).subscribe({
          next: (info) => {
            this.loadedTabs.add('fiscal');
            this.fiscal.set(info);
            this.fiscalState.set('ready');
          },
          error: (error: unknown) => this.fiscalState.set(this.failState(error)),
        });
    }
  }

  private failState(error: unknown): DialogState {
    return error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
  }

  private manifestErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível manifestar a NFe. Tente novamente.';
    }

    const code = (error.error as { error?: string } | null)?.error;
    switch (code) {
      case 'PURCHASE_WITHOUT_FISCAL':
        return 'Esta compra não possui XML da NFe armazenado.';
      case 'PURCHASE_NOT_MANIFESTABLE':
        return 'Não é possível manifestar uma compra cancelada.';
      case 'PURCHASE_NOT_FOUND':
        return 'Compra não encontrada.';
    }

    if (error.status === 403) {
      return 'Sem permissão para manifestar a NFe.';
    }

    if (error.status === 503) {
      return 'O serviço de compras está temporariamente indisponível.';
    }

    return 'Não foi possível manifestar a NFe. Tente novamente.';
  }
}
