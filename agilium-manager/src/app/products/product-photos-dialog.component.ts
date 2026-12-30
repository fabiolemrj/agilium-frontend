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
import {
  PRODUCT_PHOTO_MAX_BYTES,
  PRODUCT_PHOTO_MAX_DESCRIPTION_LENGTH,
  ProductPhoto,
} from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

type DialogState = 'loading' | 'ready' | 'error' | 'forbidden';

@Component({
  selector: 'app-product-photos-dialog',
  templateUrl: './product-photos-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './product-assets-dialog.scss'],
})
export class ProductPhotosDialogComponent implements OnInit {
  private readonly directory = inject(ProductDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly productId = input.required<string>();
  readonly productLabel = input<string>('');
  readonly canUpdate = input(false);
  readonly cancelled = output<void>();

  protected readonly state = signal<DialogState>('loading');
  protected readonly photos = signal<ProductPhoto[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly description = signal('');
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly previewLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly removing = signal(false);
  protected readonly formError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.saving() && !this.removing()) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving() && !this.removing()) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected retry(): void {
    this.load();
  }

  protected select(photo: ProductPhoto): void {
    this.showPhoto(photo.id);
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  protected updateDescription(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.description.set(target.value);
    }
  }

  protected saveDescription(event: Event): void {
    event.preventDefault();
    const photoId = this.selectedId();
    if (!photoId) {
      return;
    }

    const description = this.description().trim();
    if (description.length > PRODUCT_PHOTO_MAX_DESCRIPTION_LENGTH) {
      this.formError.set(
        `A descrição deve ter no máximo ${PRODUCT_PHOTO_MAX_DESCRIPTION_LENGTH} caracteres.`,
      );
      return;
    }

    this.formError.set(null);
    this.saving.set(true);
    this.directory.updatePhoto(this.productId(), photoId, { description }).subscribe({
      next: () => {
        this.saving.set(false);
        this.photos.update((current) =>
          current.map((photo) =>
            photo.id === photoId
              ? { ...photo, description: description.length > 0 ? description : null }
              : photo,
          ),
        );
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.writeErrorMessage(error, 'salvar'));
      },
    });
  }

  protected async onNewFile(event: Event): Promise<void> {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    const dataUrl = await this.readJpeg(file);
    if (dataUrl === null) {
      return;
    }

    this.formError.set(null);
    this.saving.set(true);
    this.directory.addPhoto(this.productId(), { description: null, contentBase64: dataUrl }).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.load(created.id);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.writeErrorMessage(error, 'adicionar'));
      },
    });
  }

  protected async onReplaceFile(event: Event): Promise<void> {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    const photoId = this.selectedId();
    const file = input.files?.[0];
    input.value = '';
    if (photoId === null || !file) {
      return;
    }

    const dataUrl = await this.readJpeg(file);
    if (dataUrl === null) {
      return;
    }

    this.formError.set(null);
    this.saving.set(true);
    this.directory.updatePhoto(this.productId(), photoId, { contentBase64: dataUrl }).subscribe({
      next: () => {
        this.saving.set(false);
        this.showPhoto(photoId);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(this.writeErrorMessage(error, 'salvar'));
      },
    });
  }

  protected remove(): void {
    const photoId = this.selectedId();
    if (photoId === null) {
      return;
    }

    if (!window.confirm('Deseja realmente remover a foto do produto?')) {
      return;
    }

    this.formError.set(null);
    this.removing.set(true);
    this.directory.deletePhoto(this.productId(), photoId).subscribe({
      next: () => {
        this.removing.set(false);
        this.load();
      },
      error: (error: unknown) => {
        this.removing.set(false);
        this.formError.set(this.writeErrorMessage(error, 'remover'));
      },
    });
  }

  private load(selectId: string | null = null): void {
    this.state.set('loading');
    this.directory.getPhotos(this.productId()).subscribe({
      next: (photos) => {
        this.photos.set(photos);
        this.state.set('ready');
        this.showPhoto(selectId ?? photos[0]?.id ?? null);
      },
      error: (error: unknown) => {
        this.photos.set([]);
        this.selectedId.set(null);
        this.previewUrl.set(null);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private showPhoto(photoId: string | null): void {
    this.selectedId.set(photoId);
    this.previewUrl.set(null);
    this.previewLoading.set(false);
    const photo = this.photos().find((item) => item.id === photoId);
    this.description.set(photo?.description ?? '');
    if (photoId === null) {
      return;
    }

    this.previewLoading.set(true);
    this.directory.getPhotoContent(this.productId(), photoId).subscribe({
      next: (buffer) => {
        if (this.selectedId() !== photoId) {
          return;
        }

        this.previewLoading.set(false);
        this.previewUrl.set(this.toDataUrl(buffer));
      },
      error: () => {
        if (this.selectedId() !== photoId) {
          return;
        }

        this.previewLoading.set(false);
        this.previewUrl.set(null);
        this.formError.set('Não foi possível carregar a imagem da foto.');
      },
    });
  }

  private toDataUrl(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }

    return `data:image/jpeg;base64,${btoa(binary)}`;
  }

  private readJpeg(file: File): Promise<string | null> {
    const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
    if (!isJpeg) {
      this.formError.set('Selecione uma imagem JPEG.');
      return Promise.resolve(null);
    }

    if (file.size === 0) {
      this.formError.set('A imagem selecionada está vazia.');
      return Promise.resolve(null);
    }

    if (file.size > PRODUCT_PHOTO_MAX_BYTES) {
      this.formError.set('A imagem deve ter no máximo 5 MB.');
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => {
        this.formError.set('Não foi possível ler o arquivo selecionado.');
        resolve(null);
      };
      reader.readAsDataURL(file);
    });
  }

  private writeErrorMessage(error: unknown, action: 'adicionar' | 'salvar' | 'remover'): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 404 && code === 'PHOTO_NOT_FOUND') {
        return 'Foto não encontrada. Reabra a lista para atualizar.';
      }

      if (error.status === 404) {
        return 'Produto não encontrado.';
      }

      if (error.status === 403) {
        return 'Sem permissão para alterar fotos do produto.';
      }

      if (error.status === 400) {
        return 'Verifique a imagem selecionada: apenas JPEG de até 5 MB.';
      }
    }

    return `Não foi possível ${action} a foto. Tente novamente.`;
  }
}
