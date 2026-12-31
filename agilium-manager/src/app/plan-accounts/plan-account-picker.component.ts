import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  PlanAccountItem,
  planAccountTypeLabel,
} from './plan-account.models';
import { PlanAccountService } from './plan-account.service';

type PickerState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

@Component({
  selector: 'app-plan-account-picker',
  templateUrl: './plan-account-picker.component.html',
  styleUrls: ['../shared/form-dialog.scss', './plan-account-picker.component.scss'],
})
export class PlanAccountPickerComponent implements OnInit {
  private readonly accounts = inject(PlanAccountService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly selected = output<PlanAccountItem>();
  readonly cancelled = output<void>();

  protected readonly items = signal<PlanAccountItem[]>([]);
  protected readonly state = signal<PickerState>('loading');
  protected readonly searchText = signal('');
  protected readonly selectedId = signal<string | null>(null);

  protected readonly visibleItems = computed(() => {
    const search = this.searchText().trim().toLowerCase();
    const rows = this.items();
    if (search.length === 0) {
      return rows;
    }

    const matches = new Set(
      rows
        .filter(
          (row) =>
            row.code.toLowerCase().includes(search)
            || row.name.toLowerCase().includes(search),
        )
        .map((row) => row.id),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    const keep = new Set(matches);
    for (const id of matches) {
      let parentId = byId.get(id)?.parentId ?? null;
      while (parentId) {
        keep.add(parentId);
        parentId = byId.get(parentId)?.parentId ?? null;
      }
    }

    return rows.filter((row) => keep.has(row.id));
  });

  protected readonly selectedItem = computed(() =>
    this.items().find((item) => item.id === this.selectedId()) ?? null,
  );

  protected readonly typeLabel = planAccountTypeLabel;

  ngOnInit(): void {
    this.load();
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

  protected updateSearch(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.searchText.set(target.value);
    }
  }

  protected choose(item: PlanAccountItem): void {
    if (!item.selectable) {
      return;
    }

    this.selectedId.set(item.id);
  }

  protected confirmSelection(): void {
    const item = this.selectedItem();
    if (item && item.selectable) {
      this.selected.emit(item);
    }
  }

  protected selectAndEmit(item: PlanAccountItem): void {
    if (!item.selectable) {
      return;
    }

    this.selectedId.set(item.id);
    this.selected.emit(item);
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  private load(): void {
    this.state.set('loading');
    this.accounts.getTree(1).subscribe({
      next: (items) => {
        this.items.set(items);
        this.state.set(items.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => {
        this.items.set([]);
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }
}
