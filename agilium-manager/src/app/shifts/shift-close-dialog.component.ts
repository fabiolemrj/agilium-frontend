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
  SHIFT_OBSERVATIONS_MAX_LENGTH,
  ShiftItem,
  formatShiftDate,
  formatShiftDateTime,
  shiftWriteErrorMessage,
} from './shift.models';
import { ShiftService } from './shift.service';

@Component({
  selector: 'app-shift-close-dialog',
  templateUrl: './shift-close-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './shift-close-dialog.component.scss'],
})
export class ShiftCloseDialogComponent implements OnInit {
  private readonly directory = inject(ShiftService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly shift = input.required<ShiftItem>();
  readonly closed = output<void>();
  readonly cancelled = output<void>();

  protected readonly observations = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly observationsMaxLength = SHIFT_OBSERVATIONS_MAX_LENGTH;
  protected readonly formatDate = formatShiftDate;
  protected readonly formatDateTime = formatShiftDateTime;

  ngOnInit(): void {
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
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

  protected updateObservations(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) {
      this.observations.set(target.value);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const observations = this.observations().trim();
    if (observations.length > SHIFT_OBSERVATIONS_MAX_LENGTH) {
      this.formError.set(
        `As observações devem ter no máximo ${SHIFT_OBSERVATIONS_MAX_LENGTH} caracteres.`,
      );
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    this.directory.closeShift(this.shift().id, observations).subscribe({
      next: () => {
        this.saving.set(false);
        this.closed.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(describeError(error));
      },
    });
  }
}

function describeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { error?: string } | null;
    return shiftWriteErrorMessage(error.status, body?.error);
  }

  return shiftWriteErrorMessage(0);
}
