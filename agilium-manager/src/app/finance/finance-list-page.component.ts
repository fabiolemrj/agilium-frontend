import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { WritableSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { PlanAccountItem } from '../plan-accounts/plan-account.models';
import { PlanAccountPickerComponent } from '../plan-accounts/plan-account-picker.component';
import {
  FinanceEntry,
  FinanceEntryDetails,
  FinanceKind,
  FinanceLookups,
  FinancePeriodField,
  FinanceStatusFilter,
  FinanceSummary,
  FinanceWriteRequest,
} from './finance.models';
import { FinanceService } from './finance.service';

type ListState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

type FinanceFormField =
  | 'partyId'
  | 'categoryId'
  | 'accountPlanId'
  | 'dueDate'
  | 'description'
  | 'baseAmount'
  | 'discountAmount'
  | 'additionAmount'
  | 'kind'
  | 'notes'
  | 'invoiceNumber'
  | 'invoiceDate';

const EMPTY_SUMMARY: FinanceSummary = {
  totalAmount: 0,
  overdueAmount: 0,
  dueTodayAmount: 0,
  consolidatedAmount: 0,
};

const EMPTY_LOOKUPS: FinanceLookups = {
  parties: [],
  categories: [],
  accounts: [],
};

const FINANCE_TAGS: Record<
  FinanceKind,
  { create: string; update: string; remove: string; consolidate: string; installments: string }
> = {
  payable: {
    create: 'TAG:2080',
    update: 'TAG:2083',
    remove: 'TAG:2081',
    consolidate: 'TAG:2085',
    installments: 'TAG:2086',
  },
  receivable: {
    create: 'TAG:2088',
    update: 'TAG:2091',
    remove: 'TAG:2089',
    consolidate: 'TAG:2093',
    installments: 'TAG:2094',
  },
};

const FIELD_ORDER: readonly FinanceFormField[] = [
  'partyId',
  'categoryId',
  'accountPlanId',
  'dueDate',
  'description',
  'baseAmount',
  'discountAmount',
  'additionAmount',
  'kind',
  'invoiceNumber',
  'invoiceDate',
  'notes',
];

const FIELD_ELEMENT_IDS: Record<FinanceFormField, string> = {
  partyId: 'finance-form-party',
  categoryId: 'finance-form-category',
  accountPlanId: 'finance-form-account-plan',
  dueDate: 'finance-form-due-date',
  description: 'finance-form-description',
  baseAmount: 'finance-form-base-amount',
  discountAmount: 'finance-form-discount',
  additionAmount: 'finance-form-addition',
  kind: 'finance-form-kind',
  invoiceNumber: 'finance-form-invoice-number',
  invoiceDate: 'finance-form-invoice-date',
  notes: 'finance-form-notes',
};

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MAX_INSTALLMENTS = 60;

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function currentMonthRange(reference: Date = new Date()): { from: string; to: string } {
  return {
    from: toIsoDate(new Date(reference.getFullYear(), reference.getMonth(), 1)),
    to: toIsoDate(new Date(reference.getFullYear(), reference.getMonth() + 1, 0)),
  };
}

export function formatIsoDate(value: string | null): string {
  if (!value) {
    return '—';
  }

  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function parseAmount(value: string): number {
  const normalized = value.trim().replace(',', '.');
  return normalized.length === 0 ? Number.NaN : Number(normalized);
}

@Component({
  selector: 'app-finance-list-page',
  imports: [RouterLink, CurrencyPipe, PlanAccountPickerComponent],
  templateUrl: './finance-list-page.component.html',
  styleUrl: './finance-list-page.component.scss',
})
export class FinanceListPageComponent implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly modalDialog = viewChild<ElementRef<HTMLElement>>('modalDialog');
  private readonly installmentDialog = viewChild<ElementRef<HTMLElement>>('installmentDialog');
  private loadSequence = 0;

  protected readonly kind = signal<FinanceKind>('payable');
  protected readonly entries = signal<FinanceEntry[]>([]);
  protected readonly lookups = signal<FinanceLookups>(EMPTY_LOOKUPS);
  protected readonly summary = signal<FinanceSummary>(EMPTY_SUMMARY);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<FinanceStatusFilter>('all');
  protected readonly periodField = signal<FinancePeriodField>('due');
  protected readonly periodFrom = signal('');
  protected readonly periodTo = signal('');
  protected readonly state = signal<ListState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () =>
    Math.max(1, Math.ceil(this.totalCount() / this.pageSize));

  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly fieldErrors = signal<Partial<Record<FinanceFormField, string>>>({});
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly formPartyId = signal('');
  protected readonly formCategoryId = signal('');
  protected readonly formAccountPlanId = signal('');
  protected readonly formDueDate = signal('');
  protected readonly formDescription = signal('');
  protected readonly formBaseAmount = signal('0');
  protected readonly formDiscountAmount = signal('0');
  protected readonly formAdditionAmount = signal('0');
  protected readonly formKind = signal('eventual');
  protected readonly formNotes = signal('');
  protected readonly formInvoiceNumber = signal('');
  protected readonly formInvoiceDate = signal('');
  protected readonly accountPickerOpen = signal(false);
  protected readonly installmentTarget = signal<FinanceEntry | null>(null);
  protected readonly installmentCount = signal('1');
  protected readonly installmentError = signal<string | null>(null);
  protected readonly installmentSaving = signal(false);

  private readonly formFields: Record<FinanceFormField, WritableSignal<string>> = {
    partyId: this.formPartyId,
    categoryId: this.formCategoryId,
    accountPlanId: this.formAccountPlanId,
    dueDate: this.formDueDate,
    description: this.formDescription,
    baseAmount: this.formBaseAmount,
    discountAmount: this.formDiscountAmount,
    additionAmount: this.formAdditionAmount,
    kind: this.formKind,
    notes: this.formNotes,
    invoiceNumber: this.formInvoiceNumber,
    invoiceDate: this.formInvoiceDate,
  };

  protected readonly title = computed(() =>
    this.kind() === 'payable' ? 'Contas a pagar' : 'Contas a receber',
  );
  protected readonly partyColumn = computed(() =>
    this.kind() === 'payable' ? 'Fornecedor' : 'Cliente',
  );
  protected readonly summaryTitle = computed(() =>
    this.kind() === 'payable' ? 'Total das Despesas' : 'Total das Receitas',
  );
  protected readonly partyOptions = computed(() => this.lookups().parties);
  protected readonly canCreate = computed(() =>
    this.hasTag(FINANCE_TAGS[this.kind()].create),
  );
  protected readonly canUpdate = computed(() =>
    this.hasTag(FINANCE_TAGS[this.kind()].update),
  );
  protected readonly canDelete = computed(() =>
    this.hasTag(FINANCE_TAGS[this.kind()].remove),
  );
  protected readonly canConsolidate = computed(() =>
    this.hasTag(FINANCE_TAGS[this.kind()].consolidate),
  );
  protected readonly canInstallments = computed(() =>
    this.hasTag(FINANCE_TAGS[this.kind()].installments),
  );

  constructor() {
    effect(() => {
      const open = this.formOpen();
      const dialog = this.modalDialog();
      if (open && dialog) {
        dialog.nativeElement.focus();
      }
    });
    effect(() => {
      const target = this.installmentTarget();
      const dialog = this.installmentDialog();
      if (target && dialog) {
        const input = dialog.nativeElement.querySelector<HTMLInputElement>('input');
        (input ?? dialog.nativeElement).focus();
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.accountPickerOpen()) {
      this.closeAccountPicker();
      return;
    }

    if (this.installmentTarget() && !this.installmentSaving()) {
      this.cancelInstallments();
      return;
    }

    if (this.formOpen() && !this.saving()) {
      this.cancelForm();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (!this.saving() && event.target === event.currentTarget) {
      this.cancelForm();
    }
  }

  ngOnInit(): void {
    const kind = this.route.snapshot.data['kind'] as FinanceKind | undefined;
    this.kind.set(kind === 'receivable' ? 'receivable' : 'payable');
    const range = currentMonthRange();
    this.periodFrom.set(range.from);
    this.periodTo.set(range.to);
    this.loadLookups();
    this.loadPage(1);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected updateStatusFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.statusFilter.set(select.value as FinanceStatusFilter);
      this.loadPage(1);
    }
  }

  protected updatePeriodField(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.periodField.set(select.value === 'payment' ? 'payment' : 'due');
      this.loadPage(1);
    }
  }

  protected updatePeriodFrom(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.periodFrom.set(input.value);
      this.loadPage(1);
    }
  }

  protected updatePeriodTo(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.periodTo.set(input.value);
      this.loadPage(1);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.loadPage(1);
  }

  protected previousPage(): void {
    if (this.page() > 1) {
      this.loadPage(this.page() - 1);
    }
  }

  protected nextPage(): void {
    if (this.page() < this.pageCount()) {
      this.loadPage(this.page() + 1);
    }
  }

  protected retry(): void {
    this.loadPage(this.page());
  }

  protected fieldError(field: FinanceFormField): string | null {
    return this.fieldErrors()[field] ?? null;
  }

  protected updateFormField(field: FinanceFormField, event: Event): void {
    const target = event.target;
    if (
      target instanceof HTMLInputElement
      || target instanceof HTMLSelectElement
      || target instanceof HTMLTextAreaElement
    ) {
      this.formFields[field].set(target.value);
    }

    this.clearFieldError(field);
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.formError.set(null);
    this.fieldErrors.set({});
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formPartyId.set(this.partyOptions()[0]?.id ?? '');
    this.formCategoryId.set(this.lookups().categories[0]?.id ?? '');
    this.formAccountPlanId.set('');
    this.formDueDate.set(toIsoDate(new Date()));
    this.formDescription.set('');
    this.formBaseAmount.set('0');
    this.formDiscountAmount.set('0');
    this.formAdditionAmount.set('0');
    this.formKind.set('eventual');
    this.formNotes.set('');
    this.formInvoiceNumber.set('');
    this.formInvoiceDate.set('');
    this.formOpen.set(true);
  }

  protected openEdit(entry: FinanceEntry): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.finance.getDetails(this.kind(), entry.id).subscribe({
      next: (details) => this.populateForm(details),
      error: () => this.actionError.set('Não foi possível carregar a conta para edição.'),
    });
  }

  protected cancelForm(): void {
    this.formOpen.set(false);
    this.accountPickerOpen.set(false);
    this.editingId.set(null);
    this.formError.set(null);
    this.fieldErrors.set({});
  }

  protected openAccountPicker(): void {
    this.accountPickerOpen.set(true);
  }

  protected closeAccountPicker(): void {
    this.accountPickerOpen.set(false);
  }

  protected onAccountPicked(account: PlanAccountItem): void {
    this.formAccountPlanId.set(account.id);
    this.accountPickerOpen.set(false);
    this.clearFieldError('accountPlanId');
  }

  protected submitForm(event: Event): void {
    event.preventDefault();
    const errors = this.validateForm();
    if (Object.keys(errors).length > 0) {
      this.fieldErrors.set(errors);
      this.formError.set('Corrija os campos destacados.');
      this.focusFirstInvalid(errors);
      return;
    }

    const request: FinanceWriteRequest = {
      partyId: this.formPartyId(),
      description: this.formDescription().trim(),
      baseAmount: parseAmount(this.formBaseAmount()),
      discountAmount: parseAmount(
        this.formDiscountAmount().trim().length === 0 ? '0' : this.formDiscountAmount(),
      ),
      additionAmount: parseAmount(
        this.formAdditionAmount().trim().length === 0 ? '0' : this.formAdditionAmount(),
      ),
      categoryId: this.formCategoryId(),
      accountPlanId: this.formAccountPlanId() || null,
      dueDate: this.formDueDate(),
      notes: this.formNotes().trim() || null,
      invoiceNumber: this.formInvoiceNumber().trim() || null,
      invoiceDate: this.formInvoiceDate() || null,
      kind: this.formKind() === 'fixed' ? 'fixed' : 'eventual',
    };

    const editingId = this.editingId();
    this.saving.set(true);
    this.formError.set(null);
    this.fieldErrors.set({});
    const operation = editingId
      ? this.finance.update(this.kind(), editingId, request)
      : this.finance.create(this.kind(), request);
    operation.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editingId.set(null);
        this.actionMessage.set(
          editingId ? 'Conta atualizada com sucesso.' : 'Conta criada com sucesso.',
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.applySaveError(error);
      },
    });
  }

  protected removeEntry(entry: FinanceEntry): void {
    if (!window.confirm('Deseja excluir a conta selecionada?')) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.finance.remove(this.kind(), entry.id).subscribe({
      next: () => {
        this.actionMessage.set('Conta excluída com sucesso.');
        const targetPage = this.entries().length === 1 && this.page() > 1
          ? this.page() - 1
          : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.actionError.set(this.writeErrorMessage(error, 'excluir'));
      },
    });
  }

  protected consolidateEntry(entry: FinanceEntry): void {
    const consolidating = entry.status !== 'consolidated';
    const question = consolidating
      ? 'Confirma a consolidação da conta selecionada?'
      : 'Deseja desconsolidar a conta selecionada?';
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    const operation = consolidating
      ? this.finance.consolidate(this.kind(), entry.id)
      : this.finance.reopen(this.kind(), entry.id);
    operation.subscribe({
      next: () => {
        this.actionMessage.set(
          consolidating
            ? 'Conta consolidada com sucesso.'
            : 'Conta foi desconsolidada com sucesso.',
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.actionError.set(
          this.writeErrorMessage(error, consolidating ? 'consolidar' : 'desconsolidar'),
        );
      },
    });
  }

  protected openInstallments(entry: FinanceEntry): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.installmentError.set(null);
    this.installmentCount.set('1');
    this.installmentTarget.set(entry);
  }

  protected cancelInstallments(): void {
    this.installmentTarget.set(null);
    this.installmentError.set(null);
  }

  protected updateInstallmentCount(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.installmentCount.set(target.value);
      this.installmentError.set(null);
    }
  }

  protected onInstallmentsBackdrop(event: MouseEvent): void {
    if (!this.installmentSaving() && event.target === event.currentTarget) {
      this.cancelInstallments();
    }
  }

  protected submitInstallments(event: Event): void {
    event.preventDefault();
    const entry = this.installmentTarget();
    if (!entry) {
      return;
    }

    const count = Number(this.installmentCount().trim());
    if (!Number.isInteger(count) || count < 1 || count > MAX_INSTALLMENTS) {
      this.installmentError.set(`Informe um número inteiro entre 1 e ${MAX_INSTALLMENTS}.`);
      this.host.nativeElement
        .querySelector<HTMLElement>('#finance-installments-count')
        ?.focus();
      return;
    }

    this.installmentSaving.set(true);
    this.installmentError.set(null);
    this.finance.createInstallments(this.kind(), entry.id, count).subscribe({
      next: (result) => {
        this.installmentSaving.set(false);
        this.installmentTarget.set(null);
        this.actionMessage.set(
          `Parcelas criadas: ${result.created}. Total de parcelas: ${result.totalInstallments}.`,
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.installmentSaving.set(false);
        this.installmentError.set(this.writeErrorMessage(error, 'gerar parcelas'));
      },
    });
  }

  protected formatDate(value: string | null): string {
    return formatIsoDate(value);
  }

  protected isRoot(entry: FinanceEntry): boolean {
    return !entry.parentId || entry.parentId === entry.id;
  }

  protected hasRowActions(entry: FinanceEntry): boolean {
    if (entry.status === 'consolidated') {
      return this.canConsolidate();
    }

    if (entry.status !== 'pending') {
      return false;
    }

    return this.canUpdate()
      || this.canDelete()
      || this.canConsolidate()
      || (this.canInstallments() && this.isRoot(entry));
  }

  protected statusLabel(status: string): string {
    return status === 'pending' ? 'Prevista' : status === 'consolidated' ? 'Consolidada' : '—';
  }

  protected kindLabel(kind: string): string {
    return kind === 'eventual' ? 'Eventual' : kind === 'fixed' ? 'Fixa' : '—';
  }

  private populateForm(details: FinanceEntryDetails): void {
    this.editingId.set(details.id);
    this.formPartyId.set(details.partyId);
    this.formCategoryId.set(details.categoryId ?? '');
    this.formAccountPlanId.set(details.accountPlanId ?? '');
    this.formDueDate.set(details.dueDate ?? '');
    this.formDescription.set(details.description);
    this.formBaseAmount.set(String(details.baseAmount));
    this.formDiscountAmount.set(String(details.discountAmount));
    this.formAdditionAmount.set(String(details.additionAmount));
    this.formKind.set(details.kind === 'fixed' ? 'fixed' : 'eventual');
    this.formNotes.set(details.notes ?? '');
    this.formInvoiceNumber.set(details.invoiceNumber ?? '');
    this.formInvoiceDate.set(details.invoiceDate ?? '');
    this.formError.set(null);
    this.fieldErrors.set({});
    this.formOpen.set(true);
  }

  private clearFieldError(field: FinanceFormField): void {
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

  private validateForm(): Partial<Record<FinanceFormField, string>> {
    const errors: Partial<Record<FinanceFormField, string>> = {};
    const party = this.kind() === 'payable' ? 'fornecedor' : 'cliente';

    if (!this.formPartyId()) {
      errors.partyId = `Selecione o ${party}.`;
    }
    if (!this.formCategoryId()) {
      errors.categoryId = 'Selecione a categoria.';
    }
    if (!this.formDueDate()) {
      errors.dueDate = 'Informe a data de vencimento.';
    } else if (!ISO_DATE_PATTERN.test(this.formDueDate())) {
      errors.dueDate = 'Data de vencimento inválida.';
    }

    const description = this.formDescription().trim();
    if (description.length === 0) {
      errors.description = 'Informe a descrição.';
    } else if (description.length > 100) {
      errors.description = 'A descrição deve ter no máximo 100 caracteres.';
    }

    const baseAmount = parseAmount(this.formBaseAmount());
    if (Number.isNaN(baseAmount)) {
      errors.baseAmount = 'Informe o valor.';
    } else if (baseAmount < 0) {
      errors.baseAmount = 'O valor não pode ser negativo.';
    }

    const discountAmount = parseAmount(
      this.formDiscountAmount().trim().length === 0 ? '0' : this.formDiscountAmount(),
    );
    if (Number.isNaN(discountAmount)) {
      errors.discountAmount = 'Desconto inválido.';
    } else if (discountAmount < 0) {
      errors.discountAmount = 'O desconto não pode ser negativo.';
    }

    const additionAmount = parseAmount(
      this.formAdditionAmount().trim().length === 0 ? '0' : this.formAdditionAmount(),
    );
    if (Number.isNaN(additionAmount)) {
      errors.additionAmount = 'Acréscimo inválido.';
    } else if (additionAmount < 0) {
      errors.additionAmount = 'O acréscimo não pode ser negativo.';
    }

    if (this.formInvoiceNumber().trim().length > 45) {
      errors.invoiceNumber = 'O número da NF deve ter no máximo 45 caracteres.';
    }

    const invoiceDate = this.formInvoiceDate();
    if (invoiceDate && !ISO_DATE_PATTERN.test(invoiceDate)) {
      errors.invoiceDate = 'Data da NF inválida.';
    }

    if (this.formNotes().trim().length > 255) {
      errors.notes = 'A observação deve ter no máximo 255 caracteres.';
    }

    return errors;
  }

  private focusFirstInvalid(errors: Partial<Record<FinanceFormField, string>>): void {
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (!first) {
      return;
    }

    this.host.nativeElement
      .querySelector<HTMLElement>(`#${FIELD_ELEMENT_IDS[first]}`)
      ?.focus();
  }

  private applySaveError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 400) {
      const body = error.error as { error?: string; errors?: Record<string, string[]> } | null;
      if (body?.errors) {
        const fieldErrors: Partial<Record<FinanceFormField, string>> = {};
        for (const key of Object.keys(body.errors)) {
          if (key in FIELD_ELEMENT_IDS) {
            const field = key as FinanceFormField;
            fieldErrors[field] = this.serverFieldMessage(field);
          }
        }

        if (Object.keys(fieldErrors).length > 0) {
          this.fieldErrors.set(fieldErrors);
          this.formError.set('Corrija os campos destacados.');
          this.focusFirstInvalid(fieldErrors);
          return;
        }
      }

      if (body?.error === 'FINANCE_REFERENCE_MISSING') {
        const party = this.kind() === 'payable' ? 'Fornecedor' : 'Cliente';
        this.formError.set(
          `${party}, categoria ou plano de contas não encontrado no cadastro.`,
        );
        return;
      }
    }

    this.formError.set(this.writeErrorMessage(error, 'salvar'));
  }

  private serverFieldMessage(field: FinanceFormField): string {
    switch (field) {
      case 'partyId':
        return this.kind() === 'payable' ? 'Fornecedor inválido.' : 'Cliente inválido.';
      case 'categoryId':
        return 'Categoria inválida.';
      case 'accountPlanId':
        return 'Plano de contas inválido.';
      case 'dueDate':
        return 'Data de vencimento inválida.';
      case 'description':
        return 'Descrição inválida.';
      case 'baseAmount':
        return 'Valor inválido.';
      case 'discountAmount':
        return 'Desconto inválido.';
      case 'additionAmount':
        return 'Acréscimo inválido.';
      case 'kind':
        return 'Tipo inválido.';
      case 'invoiceNumber':
        return 'Número da NF inválido.';
      case 'invoiceDate':
        return 'Data da NF inválida.';
      case 'notes':
        return 'Observação inválida.';
      default:
        return 'Valor inválido.';
    }
  }

  private writeErrorMessage(error: unknown, action: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 409) {
        const code = (error.error as { error?: string } | null)?.error;
        switch (code) {
          case 'FINANCE_ENTRY_ALREADY_CONSOLIDATED':
            return 'Conta já está consolidada.';
          case 'FINANCE_ENTRY_NOT_CONSOLIDATED':
            return 'Conta já está prevista.';
          case 'FINANCE_INSTALLMENT_NOT_ROOT':
            return this.kind() === 'payable'
              ? 'Para criar novas parcelas, selecione a parcela nº 1 da conta a pagar!'
              : 'Para criar novas parcelas, selecione a parcela nº 1 da conta a receber!';
          case 'FINANCE_INSTALLMENT_LOCKED':
            return 'Essa operação não pode ser realizada, pois um ou mais parcelas foram consolidadas!';
          case 'FINANCE_ENTRY_CONSOLIDATED':
            return this.consolidatedMessage(action);
          default:
            return 'Conta consolidada não pode ser alterada nem excluída.';
        }
      }

      if (error.status === 403) {
        return 'Sem permissão para esta operação.';
      }

      if (error.status === 404) {
        return 'Conta não encontrada.';
      }

      if (error.status === 400) {
        return 'Verifique os dados informados.';
      }
    }

    return `Não foi possível ${action} a conta. Tente novamente.`;
  }

  private consolidatedMessage(action: string): string {
    if (action !== 'excluir') {
      return 'Conta consolidada não pode ser alterada.';
    }

    return this.kind() === 'payable'
      ? 'Não é possível excluir essa despesa, pois ela está consolidada.'
      : 'Não é possível excluir essa conta por que ela está consolidada ou possui contas relacionadas consolidadas.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadLookups(): void {
    this.finance.getLookups(this.kind()).subscribe({
      next: (lookups) => this.lookups.set(lookups),
      error: () => this.lookups.set(EMPTY_LOOKUPS),
    });
  }

  private loadPage(page: number): void {
    const sequence = ++this.loadSequence;
    this.state.set('loading');
    this.finance
      .getPage(this.kind(), {
        search: this.searchText(),
        status: this.statusFilter(),
        periodField: this.periodField(),
        periodFrom: this.periodFrom(),
        periodTo: this.periodTo(),
        page,
        pageSize: this.pageSize,
      })
      .subscribe({
        next: (result) => {
          if (sequence !== this.loadSequence) {
            return;
          }

          this.entries.set(result.items);
          this.summary.set(result.summary);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          if (sequence !== this.loadSequence) {
            return;
          }

          this.entries.set([]);
          this.summary.set(EMPTY_SUMMARY);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
