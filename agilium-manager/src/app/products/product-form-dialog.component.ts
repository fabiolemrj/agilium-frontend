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
  COMPANY_TAX_REGIME_NORMAL,
  PRODUCT_CLASSIFICATIONS,
  PRODUCT_STATUSES,
  PRODUCT_STORAGE_ORIGINS,
  PRODUCT_TYPES,
  ProductCfop,
  ProductReference,
  ProductSubGroupReference,
  ProductTaxCode,
  ProductUnit,
  ProductWriteRequest,
} from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

interface ProductFormState {
  name: string;
  classification: string;
  type: string;
  status: string;
  stockReturns: string;
  scale: string;
  purchaseUnit: string;
  saleUnit: string;
  relation: string;
  price: string;
  minQuantity: string;
  volume: string;
  ncm: string;
  cest: string;
  sefaz: string;
  anp: string;
  serviceCode: string;
  ibptFederal: string;
  ibptState: string;
  ibptMunicipal: string;
  ibptImported: string;
  averageCost: string;
  lastPurchasePrice: string;
  nuCfop: string;
  storageOrigin: string;
  groupId: string;
  subGroupId: string;
  departmentId: string;
  brandId: string;
  icmsCst: string;
  icmsRate: string;
  icmsReduction: string;
  icmsStRate: string;
  icmsStMva: string;
  icmsStReduction: string;
  ipiCst: string;
  ipiRate: string;
  pisCst: string;
  pisRate: string;
  cofinsCst: string;
  cofinsRate: string;
}

type ProductFormField = keyof ProductFormState;
type ProductFormTab = 'general' | 'fiscal' | 'taxes';

const numericFields: readonly ProductFormField[] = [
  'relation',
  'price',
  'minQuantity',
  'averageCost',
  'ibptFederal',
  'ibptState',
  'ibptMunicipal',
  'ibptImported',
  'icmsRate',
  'icmsReduction',
  'icmsStRate',
  'icmsStMva',
  'icmsStReduction',
  'ipiRate',
  'pisRate',
  'cofinsRate',
];

const taxCodeFields: readonly ProductFormField[] = ['icmsCst', 'ipiCst', 'pisCst', 'cofinsCst'];

const fiscalFields = new Set<ProductFormField>(['ncm', 'cest', 'sefaz', 'anp', 'serviceCode']);

const taxFields = new Set<ProductFormField>([
  'ibptFederal',
  'ibptState',
  'ibptMunicipal',
  'ibptImported',
  'nuCfop',
  'storageOrigin',
  'icmsCst',
  'icmsRate',
  'icmsReduction',
  'icmsStRate',
  'icmsStMva',
  'icmsStReduction',
  'ipiCst',
  'ipiRate',
  'pisCst',
  'pisRate',
  'cofinsCst',
  'cofinsRate',
]);

function emptyForm(): ProductFormState {
  return {
    name: '',
    classification: '1',
    type: '2',
    status: '1',
    stockReturns: '1',
    scale: '0',
    purchaseUnit: 'UN',
    saleUnit: 'UN',
    relation: '0',
    price: '0',
    minQuantity: '0',
    averageCost: '0',
    lastPurchasePrice: '0',
    nuCfop: '',
    storageOrigin: '0',
    groupId: '',
    subGroupId: '',
    departmentId: '',
    brandId: '',
    volume: '',
    ncm: '',
    cest: '',
    sefaz: '',
    anp: '',
    serviceCode: '',
    ibptFederal: '0',
    ibptState: '0',
    ibptMunicipal: '0',
    ibptImported: '0',
    icmsCst: '',
    icmsRate: '0',
    icmsReduction: '0',
    icmsStRate: '0',
    icmsStMva: '0',
    icmsStReduction: '0',
    ipiCst: '',
    ipiRate: '0',
    pisCst: '',
    pisRate: '0',
    cofinsCst: '',
    cofinsRate: '0',
  };
}

@Component({
  selector: 'app-product-form-dialog',
  templateUrl: './product-form-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './product-form-dialog.component.scss'],
})
export class ProductFormDialogComponent implements OnInit {
  private readonly directory = inject(ProductDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly productId = input<string | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  protected readonly form = signal<ProductFormState>(emptyForm());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<ProductFormField, string>>>({});
  protected readonly units = signal<ProductUnit[]>([]);
  protected readonly cstCodes = signal<ProductTaxCode[]>([]);
  protected readonly csosnCodes = signal<ProductTaxCode[]>([]);
  protected readonly groups = signal<ProductReference[]>([]);
  protected readonly subGroups = signal<ProductSubGroupReference[]>([]);
  protected readonly departments = signal<ProductReference[]>([]);
  protected readonly brands = signal<ProductReference[]>([]);
  protected readonly cfopSales = signal<ProductCfop[]>([]);
  protected readonly groupNameFallback = signal('');
  protected readonly subGroupNameFallback = signal('');
  protected readonly departmentNameFallback = signal('');
  protected readonly brandNameFallback = signal('');
  protected readonly taxRegime = signal<number | null>(null);
  protected readonly lookupsUnavailable = signal(false);
  protected readonly activeTab = signal<ProductFormTab>('general');

  protected readonly classifications = PRODUCT_CLASSIFICATIONS;
  protected readonly productTypes = PRODUCT_TYPES;
  protected readonly statuses = PRODUCT_STATUSES;
  protected readonly storageOrigins = PRODUCT_STORAGE_ORIGINS;

  protected readonly unitOptions = computed<ProductUnit[]>(() => {
    const options = [...this.units()];
    const current = this.form();
    for (const value of [current.purchaseUnit, current.saleUnit]) {
      const sigla = value.trim();
      if (
        sigla.length > 0 &&
        !options.some((unit) => unit.sigla.toUpperCase() === sigla.toUpperCase())
      ) {
        options.push({ sigla, description: sigla });
      }
    }

    return options;
  });

  protected readonly icmsCstLabel = computed(() =>
    this.taxRegime() === COMPANY_TAX_REGIME_NORMAL ? 'CST ICMS' : 'CSOSN ICMS',
  );
  protected readonly icmsCodeOptions = computed(() =>
    this.mergeTaxCode(
      this.taxRegime() === COMPANY_TAX_REGIME_NORMAL ? this.cstCodes() : this.csosnCodes(),
      this.form().icmsCst,
    ),
  );
  protected readonly ipiCodeOptions = computed(() =>
    this.mergeTaxCode(this.cstCodes(), this.form().ipiCst),
  );
  protected readonly pisCodeOptions = computed(() =>
    this.mergeTaxCode(this.cstCodes(), this.form().pisCst),
  );
  protected readonly cofinsCodeOptions = computed(() =>
    this.mergeTaxCode(this.cstCodes(), this.form().cofinsCst),
  );
  protected readonly groupOptions = computed(() =>
    this.mergeReference(this.groups(), this.form().groupId, this.groupNameFallback()),
  );
  protected readonly subGroupOptions = computed<ProductReference[]>(() => {
    const groupId = this.form().groupId;
    const options = this.subGroups()
      .filter((item) => item.groupId === groupId)
      .map((item) => ({ id: item.id, name: item.name }));
    return this.mergeReference(options, this.form().subGroupId, this.subGroupNameFallback());
  });
  protected readonly departmentOptions = computed(() =>
    this.mergeReference(
      this.departments(),
      this.form().departmentId,
      this.departmentNameFallback(),
    ),
  );
  protected readonly brandOptions = computed(() =>
    this.mergeReference(this.brands(), this.form().brandId, this.brandNameFallback()),
  );
  protected readonly cfopCodeOptions = computed<ProductCfop[]>(() => {
    const options = [...this.cfopSales()];
    const current = this.form().nuCfop.trim();
    if (current.length > 0) {
      const code = Number(current);
      if (Number.isInteger(code) && !options.some((item) => item.code === code)) {
        options.push({ code, description: current });
      }
    }

    return options;
  });

  protected readonly isEdit = () => this.productId() !== null;

  ngOnInit(): void {
    this.loadLookups();

    const id = this.productId();
    if (id === null) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.directory.getById(id).subscribe({
      next: (detail) => {
        this.loading.set(false);
        this.form.set({
          name: detail.name,
          classification: detail.classification,
          type: String(detail.type),
          status: String(detail.status),
          stockReturns: String(detail.stockReturns),
          scale: String(detail.scale),
          purchaseUnit: detail.purchaseUnit ?? '',
          saleUnit: detail.saleUnit ?? '',
          relation: String(detail.relation),
          price: String(detail.price),
          minQuantity: String(detail.minQuantity),
          averageCost: String(detail.averageCost ?? 0),
          lastPurchasePrice: String(detail.lastPurchasePrice ?? 0),
          nuCfop: detail.nuCfop === null || detail.nuCfop === undefined ? '' : String(detail.nuCfop),
          storageOrigin: String(detail.storageOrigin ?? 0),
          groupId: detail.groupId ?? '',
          subGroupId: detail.subGroupId ?? '',
          departmentId: detail.departmentId ?? '',
          brandId: detail.brandId ?? '',
          volume: detail.volume ?? '',
          ncm: detail.ncm ?? '',
          cest: detail.cest ?? '',
          sefaz: detail.sefaz ?? '',
          anp: detail.anp ?? '',
          serviceCode: detail.serviceCode ?? '',
          ibptFederal: String(detail.ibptFederal),
          ibptState: String(detail.ibptState),
          ibptMunicipal: String(detail.ibptMunicipal),
          ibptImported: String(detail.ibptImported),
          icmsCst: detail.icmsCst ?? '',
          icmsRate: String(detail.icmsRate),
          icmsReduction: String(detail.icmsReduction),
          icmsStRate: String(detail.icmsStRate),
          icmsStMva: String(detail.icmsStMva),
          icmsStReduction: String(detail.icmsStReduction),
          ipiCst: detail.ipiCst ?? '',
          ipiRate: String(detail.ipiRate),
          pisCst: detail.pisCst ?? '',
          pisRate: String(detail.pisRate),
          cofinsCst: detail.cofinsCst ?? '',
          cofinsRate: String(detail.cofinsRate),
        });
        this.groupNameFallback.set(detail.groupName ?? '');
        this.subGroupNameFallback.set(detail.subGroupName ?? '');
        this.departmentNameFallback.set(detail.departmentName ?? '');
        this.brandNameFallback.set(detail.brandName ?? '');
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'Sem permissão para consultar produtos.'
            : 'Não foi possível carregar o produto. Tente novamente.',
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

  protected selectTab(tab: ProductFormTab): void {
    this.activeTab.set(tab);
  }

  protected updateField(field: ProductFormField, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      this.form.update((current) => ({ ...current, [field]: target.value }));
    }
    this.clearFieldError(field);
  }

  protected updateGroup(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      const groupId = target.value;
      this.form.update((current) => {
        const keepSubGroup =
          current.subGroupId.length > 0 &&
          this.subGroups().some(
            (item) => item.id === current.subGroupId && item.groupId === groupId,
          );
        return {
          ...current,
          groupId,
          subGroupId: keepSubGroup ? current.subGroupId : '',
        };
      });
    }

    this.clearFieldError('groupId');
  }

  protected fieldError(field: ProductFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const payload = this.buildRequest();
    if (payload === null) {
      return;
    }

    const id = this.productId();
    this.saving.set(true);
    this.formError.set(null);
    const request$ =
      id === null ? this.directory.create(payload) : this.directory.update(id, payload);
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
        this.units.set(lookups.units ?? []);
        this.taxRegime.set(lookups.taxRegime ?? null);
        this.cstCodes.set(lookups.cst ?? []);
        this.csosnCodes.set(lookups.csosn ?? []);
        this.groups.set(lookups.groups ?? []);
        this.subGroups.set(lookups.subGroups ?? []);
        this.departments.set(lookups.departments ?? []);
        this.brands.set(lookups.brands ?? []);
        this.cfopSales.set(lookups.cfopSales ?? []);
        this.lookupsUnavailable.set(false);
      },
      error: () => {
        this.units.set([]);
        this.cstCodes.set([]);
        this.csosnCodes.set([]);
        this.groups.set([]);
        this.subGroups.set([]);
        this.departments.set([]);
        this.brands.set([]);
        this.cfopSales.set([]);
        this.taxRegime.set(null);
        this.lookupsUnavailable.set(true);
      },
    });
  }

  private mergeReference(
    items: readonly ProductReference[],
    currentId: string,
    fallbackName: string,
  ): ProductReference[] {
    const options = [...items];
    const id = currentId.trim();
    if (id.length > 0 && !options.some((item) => item.id === id)) {
      options.push({ id, name: fallbackName || id });
    }

    return options;
  }

  private mergeTaxCode(codes: readonly ProductTaxCode[], currentValue: string): ProductTaxCode[] {
    const options = [...codes];
    const code = currentValue.trim();
    if (code.length > 0 && !options.some((item) => item.code === code)) {
      options.push({ code, description: code });
    }

    return options;
  }

  private buildRequest(): ProductWriteRequest | null {
    const current = this.form();
    const errors: Partial<Record<ProductFormField, string>> = {};

    const name = current.name.trim();
    if (name.length === 0) {
      errors.name = 'Informe o nome.';
    } else if (name.length > 50) {
      errors.name = 'O nome deve ter no máximo 50 caracteres.';
    }

    if (!this.classifications.some((item) => item.value === current.classification)) {
      errors.classification = 'Classificação inválida.';
    }

    if (!this.productTypes.some((item) => String(item.value) === current.type)) {
      errors.type = 'Tipo inválido.';
    }

    if (!this.statuses.some((item) => String(item.value) === current.status)) {
      errors.status = 'Situação inválida.';
    }

    for (const field of ['purchaseUnit', 'saleUnit'] as const) {
      if (current[field].trim().length > 5) {
        errors[field] = 'A unidade deve ter no máximo 5 caracteres.';
      }
    }

    for (const field of ['volume', 'ncm', 'cest', 'sefaz', 'anp', 'serviceCode'] as const) {
      if (current[field].trim().length > 20) {
        errors[field] = 'O valor deve ter no máximo 20 caracteres.';
      }
    }

    for (const field of taxCodeFields) {
      if (current[field].trim().length > 5) {
        errors[field] = 'O código tributário deve ter no máximo 5 caracteres.';
      }
    }

    const numbers: Partial<Record<ProductFormField, number>> = {};
    for (const field of numericFields) {
      const parsed = this.parseDecimal(current[field]);
      if (parsed === null || parsed < 0) {
        errors[field] = 'Informe um número igual ou maior que zero.';
        continue;
      }

      if (field.startsWith('ibpt') && parsed > 100) {
        errors[field] = 'O percentual deve estar entre 0 e 100.';
        continue;
      }

      numbers[field] = parsed;
    }

    const nuCfopText = current.nuCfop.trim();
    let nuCfop: number | null = null;
    if (nuCfopText.length > 0) {
      if (!/^\d{1,4}$/.test(nuCfopText) || Number(nuCfopText) <= 0) {
        errors.nuCfop = 'Informe um CFOP de venda válido (1 a 9999).';
      } else {
        nuCfop = Number(nuCfopText);
      }
    }

    if (!this.storageOrigins.some((item) => String(item.value) === current.storageOrigin)) {
      errors.storageOrigin = 'Origem do produto inválida.';
    }

    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      this.showTabForFirstError(Object.keys(errors));
      return null;
    }

    return {
      name,
      classification: current.classification,
      type: Number(current.type),
      purchaseUnit: current.purchaseUnit.trim() || null,
      saleUnit: current.saleUnit.trim() || null,
      relation: numbers.relation ?? 0,
      price: numbers.price ?? 0,
      minQuantity: numbers.minQuantity ?? 0,
      ncm: current.ncm.trim() || null,
      cest: current.cest.trim() || null,
      sefaz: current.sefaz.trim() || null,
      anp: current.anp.trim() || null,
      serviceCode: current.serviceCode.trim() || null,
      volume: current.volume.trim() || null,
      status: Number(current.status),
      stockReturns: Number(current.stockReturns),
      scale: Number(current.scale),
      groupId: current.groupId.trim() || null,
      subGroupId: current.subGroupId.trim() || null,
      departmentId: current.departmentId.trim() || null,
      brandId: current.brandId.trim() || null,
      ibptFederal: numbers.ibptFederal ?? 0,
      ibptState: numbers.ibptState ?? 0,
      ibptMunicipal: numbers.ibptMunicipal ?? 0,
      ibptImported: numbers.ibptImported ?? 0,
      icmsCst: current.icmsCst.trim() || null,
      icmsRate: numbers.icmsRate ?? 0,
      icmsReduction: numbers.icmsReduction ?? 0,
      icmsStRate: numbers.icmsStRate ?? 0,
      icmsStMva: numbers.icmsStMva ?? 0,
      icmsStReduction: numbers.icmsStReduction ?? 0,
      ipiCst: current.ipiCst.trim() || null,
      ipiRate: numbers.ipiRate ?? 0,
      pisCst: current.pisCst.trim() || null,
      pisRate: numbers.pisRate ?? 0,
      cofinsCst: current.cofinsCst.trim() || null,
      cofinsRate: numbers.cofinsRate ?? 0,
      averageCost: numbers.averageCost ?? 0,
      nuCfop,
      storageOrigin: Number(current.storageOrigin),
    };
  }

  private showTabForFirstError(fields: readonly string[]): void {
    for (const key of fields) {
      const field = key as ProductFormField;
      if (fiscalFields.has(field)) {
        this.activeTab.set('fiscal');
        return;
      }

      if (taxFields.has(field)) {
        this.activeTab.set('taxes');
        return;
      }
    }

    this.activeTab.set('general');
  }

  private parseDecimal(value: string): number | null {
    const normalized = value.trim().replace(',', '.');
    if (normalized.length === 0) {
      return null;
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private clearFieldError(field: ProductFormField): void {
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
      if (error.status === 400) {
        const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
        if (body?.errors) {
          const fieldErrors: Partial<Record<ProductFormField, string>> = {};
          for (const key of Object.keys(body.errors)) {
            if (key in emptyForm()) {
              fieldErrors[key as ProductFormField] = 'Valor inválido.';
            }
          }

          if (Object.keys(fieldErrors).length > 0) {
            this.fieldErrors.set(fieldErrors);
            this.formError.set('Corrija os campos destacados.');
            this.showTabForFirstError(Object.keys(fieldErrors));
            return;
          }
        }

        if (body?.error === 'PRODUCT_REFERENCE_MISSING') {
          this.formError.set('Referência (grupo, subgrupo, departamento ou marca) não encontrada.');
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
        this.formError.set('Sem permissão para salvar produtos.');
        return;
      }

      if (error.status === 404) {
        this.formError.set('Produto não encontrado.');
        return;
      }

      if (error.status === 409) {
        this.formError.set('Não foi possível salvar o produto: registro em uso ou duplicado.');
        return;
      }
    }

    this.formError.set('Não foi possível salvar o produto. Tente novamente.');
  }
}
