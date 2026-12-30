import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NFeImportPreview } from './purchase-directory.models';
import { PurchaseDirectoryService } from './purchase-directory.service';

const MAX_XML_BYTES = 2_000_000;

type ImportState = 'idle' | 'reading' | 'loading' | 'ready' | 'importing';

@Component({
  selector: 'app-purchase-nfe-import-dialog',
  templateUrl: './purchase-nfe-import-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './purchase-nfe-import-dialog.component.scss'],
})
export class PurchaseNFeImportDialogComponent implements AfterViewInit {
  private readonly directory = inject(PurchaseDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly imported = output<string>();
  readonly cancelled = output<void>();

  protected readonly state = signal<ImportState>('idle');
  protected readonly fileName = signal('');
  protected readonly preview = signal<NFeImportPreview | null>(null);
  protected readonly createSupplier = signal(false);
  protected readonly acceptForeignCompany = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  private readonly xmlContent = signal('');

  ngAfterViewInit(): void {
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

  protected selectFile(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.errorMessage.set(null);
    this.preview.set(null);
    this.createSupplier.set(false);
    this.acceptForeignCompany.set(false);
    this.fileName.set(file.name);

    if (file.size === 0) {
      this.state.set('idle');
      this.errorMessage.set('O arquivo XML selecionado está vazio.');
      return;
    }

    if (file.size > MAX_XML_BYTES) {
      this.state.set('idle');
      this.errorMessage.set('O arquivo XML deve ter no máximo 2 MB.');
      return;
    }

    this.state.set('reading');
    const reader = new FileReader();
    reader.onload = () => {
      const xml = typeof reader.result === 'string' ? reader.result : '';
      this.loadPreview(xml);
    };
    reader.onerror = () => {
      this.state.set('idle');
      this.errorMessage.set('Não foi possível ler o arquivo XML selecionado.');
    };
    reader.readAsText(file);
  }

  protected updateCreateSupplier(event: Event): void {
    const input = event.target;
    this.createSupplier.set(input instanceof HTMLInputElement && input.checked);
  }

  protected updateAcceptForeignCompany(event: Event): void {
    const input = event.target;
    this.acceptForeignCompany.set(input instanceof HTMLInputElement && input.checked);
  }

  protected canImport(): boolean {
    const preview = this.preview();
    if (preview === null || this.state() !== 'ready') {
      return false;
    }

    if (preview.duplicatePurchaseId !== null) {
      return false;
    }

    if (preview.supplier === null && !this.createSupplier()) {
      return false;
    }

    if (!preview.companyDocumentMatches && !this.acceptForeignCompany()) {
      return false;
    }

    return true;
  }

  protected confirm(): void {
    if (!this.canImport()) {
      return;
    }

    this.errorMessage.set(null);
    this.state.set('importing');
    this.directory
      .importNFe({
        xml: this.xmlContent(),
        createSupplier: this.createSupplier(),
        acceptForeignCompany: this.acceptForeignCompany(),
      })
      .subscribe({
        next: (result) => this.imported.emit(result.id),
        error: (error: unknown) => {
          this.state.set('ready');
          this.errorMessage.set(this.importErrorMessage(error));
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

  private loadPreview(xml: string): void {
    if (xml.trim().length === 0) {
      this.state.set('idle');
      this.errorMessage.set('O arquivo XML selecionado está vazio.');
      return;
    }

    this.xmlContent.set(xml);
    this.state.set('loading');
    this.directory.previewNFeImport(xml).subscribe({
      next: (preview) => {
        this.preview.set(preview);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.state.set('idle');
        this.errorMessage.set(this.previewErrorMessage(error));
      },
    });
  }

  private previewErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível analisar o XML da NFe. Tente novamente.';
    }

    if (error.status === 403) {
      return 'Sem permissão para importar XML da NFe.';
    }

    if (error.status === 400) {
      return 'O arquivo selecionado não é um XML de NF-e válido.';
    }

    if (error.status === 503) {
      return 'O serviço de compras está temporariamente indisponível.';
    }

    return 'Não foi possível analisar o XML da NFe. Tente novamente.';
  }

  private importErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível importar a NFe. Tente novamente.';
    }

    const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
    switch (body?.error) {
      case 'PURCHASE_INVOICE_KEY_IN_USE':
        return 'Esta NF-e já foi importada em outra compra.';
      case 'PURCHASE_SUPPLIER_NOT_FOUND':
        return 'Fornecedor não encontrado. Marque a opção para cadastrá-lo automaticamente.';
      case 'PURCHASE_FOREIGN_COMPANY_NOT_ACCEPTED':
        return 'O CNPJ do destinatário não é o da empresa logada. Marque a opção para continuar.';
    }

    if (error.status === 400 && body?.errors?.['items']) {
      return 'A NF-e possui itens com quantidade, valor unitário ou CFOP inválidos.';
    }

    if (error.status === 400 && body?.errors?.['xml']) {
      return 'O arquivo selecionado não é um XML de NF-e válido.';
    }

    if (error.status === 403) {
      return 'Sem permissão para importar XML da NFe.';
    }

    if (error.status === 503) {
      return 'O serviço de compras está temporariamente indisponível.';
    }

    return 'Não foi possível importar a NFe. Tente novamente.';
  }
}
