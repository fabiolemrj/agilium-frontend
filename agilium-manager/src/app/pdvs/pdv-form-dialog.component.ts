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
  PDV_BALANCE_BAUD_RATE_OPTIONS,
  PDV_BALANCE_DATA_BITS_OPTIONS,
  PDV_BALANCE_HANDSHAKE_OPTIONS,
  PDV_BALANCE_PARITY_OPTIONS,
  PDV_BALANCE_PORT_OPTIONS,
  PDV_BALANCE_STOP_BITS_OPTIONS,
  PDV_CERTIFICATE_PASSWORD_MAX_LENGTH,
  PDV_CERTIFICATE_PATH_MAX_LENGTH,
  PDV_CODE_MAX_LENGTH,
  PDV_NAME_MAX_LENGTH,
  PDV_PRINTER_NAME_MAX_LENGTH,
  PDV_PRINTER_PORT_MAX_LENGTH,
  PDV_SCALE_INDEX_MAX,
  PDV_SCALE_INDEX_MIN,
  PDV_SCALE_PORT_MAX_LENGTH,
  PDV_STATUSES,
  PdvStockReference,
  PdvWriteRequest,
} from './pdv-directory.models';
import { PdvDirectoryService } from './pdv-directory.service';

interface PdvFormState {
  code: string;
  name: string;
  status: string;
  stockId: string;
  certificatePath: string;
  certificatePassword: string;
  printerName: string;
  printerPort: string;
  usesDrawer: string;
  scaleModel: string;
  scaleHandshake: string;
  scaleParity: string;
  scaleStopBits: string;
  scaleDataBits: string;
  scaleBaudRate: string;
  scalePort: string;
}

type PdvFormField = keyof PdvFormState;
type PdvFormTab = 'general' | 'peripherals';

const generalFields = new Set<PdvFormField>([
  'code',
  'name',
  'status',
  'stockId',
  'certificatePath',
  'certificatePassword',
]);

const knownServerFields = new Set<string>([
  'code',
  'name',
  'status',
  'stockId',
  'certificatePath',
  'certificatePassword',
  'printerName',
  'printerPort',
  'usesDrawer',
  'scaleModel',
  'scaleHandshake',
  'scaleParity',
  'scaleStopBits',
  'scaleDataBits',
  'scaleBaudRate',
  'scalePort',
]);

function emptyForm(): PdvFormState {
  return {
    code: '',
    name: '',
    status: '1',
    stockId: '',
    certificatePath: '',
    certificatePassword: '',
    printerName: '',
    printerPort: '',
    usesDrawer: '0',
    scaleModel: '-1',
    scaleHandshake: '-1',
    scaleParity: '-1',
    scaleStopBits: '-1',
    scaleDataBits: '',
    scaleBaudRate: '',
    scalePort: '',
  };
}

@Component({
  selector: 'app-pdv-form-dialog',
  templateUrl: './pdv-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './pdv-form-dialog.component.scss'],
})
export class PdvFormDialogComponent implements OnInit {
  private readonly directory = inject(PdvDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly pdvId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<PdvFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<PdvFormField, string>>>({});
  protected readonly stocks = signal<PdvStockReference[]>([]);
  protected readonly stockNameFallback = signal('');
  protected readonly lookupsUnavailable = signal(false);
  protected readonly activeTab = signal<PdvFormTab>('general');
  protected readonly machineName = signal('');
  protected readonly hasCertificatePassword = signal(false);
  protected readonly clearPassword = signal(false);

  protected readonly statuses = PDV_STATUSES;
  protected readonly handshakeOptions = PDV_BALANCE_HANDSHAKE_OPTIONS;
  protected readonly parityOptions = PDV_BALANCE_PARITY_OPTIONS;
  protected readonly stopBitsOptions = PDV_BALANCE_STOP_BITS_OPTIONS;
  protected readonly dataBitsOptions = PDV_BALANCE_DATA_BITS_OPTIONS;
  protected readonly baudRateOptions = PDV_BALANCE_BAUD_RATE_OPTIONS;
  protected readonly balancePortOptions = PDV_BALANCE_PORT_OPTIONS;
  protected readonly codeMaxLength = PDV_CODE_MAX_LENGTH;
  protected readonly nameMaxLength = PDV_NAME_MAX_LENGTH;
  protected readonly certificatePathMaxLength = PDV_CERTIFICATE_PATH_MAX_LENGTH;
  protected readonly certificatePasswordMaxLength = PDV_CERTIFICATE_PASSWORD_MAX_LENGTH;
  protected readonly printerNameMaxLength = PDV_PRINTER_NAME_MAX_LENGTH;
  protected readonly printerPortMaxLength = PDV_PRINTER_PORT_MAX_LENGTH;
  protected readonly balancePortMaxLength = PDV_SCALE_PORT_MAX_LENGTH;

  protected readonly stockOptions = computed<PdvStockReference[]>(() => {
    const options = [...this.stocks()];
    const stockId = this.form().stockId;
    if (stockId.length > 0 && !options.some((item) => item.id === stockId)) {
      options.push({ id: stockId, name: this.stockNameFallback() || stockId });
    }

    return options;
  });

  protected readonly isEdit = () => this.pdvId() !== null;

  ngOnInit(): void {
    this.loadLookups();

    const id = this.pdvId();
    if (id === null) {
      queueMicrotask(() => this.dialog()?.nativeElement.focus());
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          code: detail.code,
          name: detail.name,
          status: String(detail.status),
          stockId: detail.stockId ?? '',
          certificatePath: detail.certificatePath ?? '',
          certificatePassword: '',
          printerName: detail.printerName ?? '',
          printerPort: detail.printerPort ?? '',
          usesDrawer: String(detail.usesDrawer),
          scaleModel: String(detail.scaleModel),
          scaleHandshake: String(detail.scaleHandshake),
          scaleParity: String(detail.scaleParity),
          scaleStopBits: String(detail.scaleStopBits),
          scaleDataBits: detail.scaleDataBits === 0 ? '' : String(detail.scaleDataBits),
          scaleBaudRate: detail.scaleBaudRate === 0 ? '' : String(detail.scaleBaudRate),
          scalePort: detail.scalePort ?? '',
        });
        this.stockNameFallback.set(detail.stockName ?? '');
        this.machineName.set(detail.machineName ?? '');
        this.hasCertificatePassword.set(detail.hasCertificatePassword);
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar PDVs.'
            : 'Não foi possível carregar o PDV. Tente novamente.',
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

  protected selectTab(tab: PdvFormTab): void {
    this.activeTab.set(tab);
  }

  protected updateField(field: PdvFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }

    this.clearFieldError(field);
  }

  protected toggleClearPassword(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.clearPassword.set(event.target.checked);
      if (event.target.checked) {
        this.form.update((current) => ({ ...current, certificatePassword: '' }));
      }

      this.clearFieldError('certificatePassword');
    }
  }

  protected fieldError(field: PdvFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.pdvId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ = id === null ? this.directory.create(payload) : this.directory.update(id, payload);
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

  private loadLookups(): void {
    this.directory.getLookups().subscribe({
      next: (lookups) => {
        this.stocks.set(lookups.stocks ?? []);
        this.lookupsUnavailable.set(false);
      },
      error: () => {
        this.stocks.set([]);
        this.lookupsUnavailable.set(true);
      },
    });
  }

  private buildRequest(): PdvWriteRequest | null {
    const current = this.form();
    const errors: Partial<Record<PdvFormField, string>> = {};

    const name = current.name.trim();
    if (name.length === 0) {
      errors.name = 'Informe a descrição do PDV.';
    } else if (name.length > PDV_NAME_MAX_LENGTH) {
      errors.name = `A descrição deve ter no máximo ${PDV_NAME_MAX_LENGTH} caracteres.`;
    }

    const code = current.code.trim();
    if (code.length > 0 && !/^\d{1,6}$/.test(code)) {
      errors.code = `O código deve ter até ${PDV_CODE_MAX_LENGTH} dígitos numéricos.`;
    }

    if (current.status !== '1' && current.status !== '0') {
      errors.status = 'Situação inválida.';
    }

    if (current.stockId.trim().length === 0) {
      errors.stockId = 'Selecione o estoque do PDV.';
    }

    const certificatePath = current.certificatePath.trim();
    if (certificatePath.length > PDV_CERTIFICATE_PATH_MAX_LENGTH) {
      errors.certificatePath =
        `O caminho do certificado deve ter no máximo ${PDV_CERTIFICATE_PATH_MAX_LENGTH} caracteres.`;
    }

    if (current.certificatePassword.length > PDV_CERTIFICATE_PASSWORD_MAX_LENGTH) {
      errors.certificatePassword =
        `A senha do certificado deve ter no máximo ${PDV_CERTIFICATE_PASSWORD_MAX_LENGTH} caracteres.`;
    }

    const printerName = current.printerName.trim();
    if (printerName.length > PDV_PRINTER_NAME_MAX_LENGTH) {
      errors.printerName =
        `A impressora deve ter no máximo ${PDV_PRINTER_NAME_MAX_LENGTH} caracteres.`;
    }

    const printerPort = current.printerPort.trim();
    if (printerPort.length > PDV_PRINTER_PORT_MAX_LENGTH) {
      errors.printerPort =
        `A porta da impressora deve ter no máximo ${PDV_PRINTER_PORT_MAX_LENGTH} caracteres.`;
    }

    if (current.usesDrawer !== '0' && current.usesDrawer !== '1') {
      errors.usesDrawer = 'Valor inválido para a gaveta.';
    } else if (current.usesDrawer === '1' && printerPort.length === 0) {
      errors.printerPort =
        'Para utilizar a gaveta integrada à impressora, informe a porta da impressora de cupom.';
    }

    const scaleModel = this.parseScaleIndex(current.scaleModel);
    if (scaleModel === null) {
      errors.scaleModel = `Informe um índice entre ${PDV_SCALE_INDEX_MIN} e ${PDV_SCALE_INDEX_MAX}.`;
    }

    const scaleHandshake = this.parseScaleOption(current.scaleHandshake, this.handshakeOptions);
    if (scaleHandshake === null) {
      errors.scaleHandshake = 'Handshake inválido.';
    }

    const scaleParity = this.parseScaleOption(current.scaleParity, this.parityOptions);
    if (scaleParity === null) {
      errors.scaleParity = 'Paridade inválida.';
    }

    const scaleStopBits = this.parseScaleOption(current.scaleStopBits, this.stopBitsOptions);
    if (scaleStopBits === null) {
      errors.scaleStopBits = 'Stop bits inválido.';
    }

    const scaleDataBits = this.parseScaleNumber(
      current.scaleDataBits,
      this.dataBitsOptions.map(String),
    );
    if (scaleDataBits === null) {
      errors.scaleDataBits = 'Data bits inválido.';
    }

    const scaleBaudRate = this.parseScaleNumber(
      current.scaleBaudRate,
      this.baudRateOptions.map(String),
    );
    if (scaleBaudRate === null) {
      errors.scaleBaudRate = 'Baud rate inválido.';
    }

    const scalePort = current.scalePort.trim();
    if (scalePort.length > PDV_SCALE_PORT_MAX_LENGTH) {
      errors.scalePort =
        `A porta da balança deve ter no máximo ${PDV_SCALE_PORT_MAX_LENGTH} caracteres.`;
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      const firstField = Object.keys(errors)[0] as PdvFormField;
      this.activeTab.set(generalFields.has(firstField) ? 'general' : 'peripherals');
      return null;
    }

    let certificatePassword: string | null = null;
    if (current.certificatePassword.length > 0) {
      certificatePassword = current.certificatePassword;
    } else if (this.clearPassword()) {
      certificatePassword = '';
    }

    return {
      code: code.length > 0 ? code : null,
      name,
      status: Number(current.status),
      stockId: current.stockId,
      certificatePath: certificatePath.length > 0 ? certificatePath : null,
      certificatePassword,
      printerName: printerName.length > 0 ? printerName : null,
      printerPort: printerPort.length > 0 ? printerPort : null,
      usesDrawer: Number(current.usesDrawer),
      scaleModel: scaleModel ?? PDV_SCALE_INDEX_MIN,
      scaleHandshake: scaleHandshake ?? PDV_SCALE_INDEX_MIN,
      scaleParity: scaleParity ?? PDV_SCALE_INDEX_MIN,
      scaleStopBits: scaleStopBits ?? PDV_SCALE_INDEX_MIN,
      scaleDataBits: scaleDataBits ?? 0,
      scaleBaudRate: scaleBaudRate ?? 0,
      scalePort: scalePort.length > 0 ? scalePort : null,
    };
  }

  private parseScaleIndex(value: string): number | null {
    const trimmed = value.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      return null;
    }

    const parsed = Number(trimmed);
    return parsed < PDV_SCALE_INDEX_MIN || parsed > PDV_SCALE_INDEX_MAX ? null : parsed;
  }

  private parseScaleOption(value: string, options: readonly string[]): number | null {
    if (value === String(PDV_SCALE_INDEX_MIN)) {
      return PDV_SCALE_INDEX_MIN;
    }

    if (!/^\d+$/.test(value)) {
      return null;
    }

    const index = Number(value);
    return index >= 0 && index < options.length ? index : null;
  }

  private parseScaleNumber(value: string, allowed: readonly string[]): number | null {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return 0;
    }

    return allowed.includes(trimmed) ? Number(trimmed) : null;
  }

  private clearFieldError(field: PdvFormField): void {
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

  private applyServerError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      if (error.status === 400) {
        const serverErrors = body?.errors ?? {};
        const fieldErrors: Partial<Record<PdvFormField, string>> = {};
        for (const key of Object.keys(serverErrors)) {
          if (knownServerFields.has(key)) {
            fieldErrors[key as PdvFormField] = 'Valor inválido.';
          }
        }

        if (Object.keys(fieldErrors).length > 0) {
          this.fieldErrors.set(fieldErrors);
          this.formError.set('Corrija os campos destacados.');
          const firstField = Object.keys(fieldErrors)[0] as PdvFormField;
          this.activeTab.set(generalFields.has(firstField) ? 'general' : 'peripherals');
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
        this.formError.set('Sem permissão para salvar PDVs.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('PDV não encontrado.');
        return;
      }

      if (error.status === 409) {
        if (body?.error === 'PDV_CODE_IN_USE') {
          this.fieldErrors.set({ code: 'Já existe um PDV com este código.' });
          this.formError.set('Corrija os campos destacados.');
          this.activeTab.set('general');
          return;
        }

        this.formError.set('Não foi possível salvar o PDV: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o PDV. Tente novamente.');
  }
}
