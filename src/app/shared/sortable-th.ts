import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'th[appSort]',
  standalone: true,
  template: `
    <button class="flex items-center gap-1 hover:text-slate-900" (click)="toggle()">
      <ng-content />
      <span class="text-slate-400 text-xs">
        @if (current === field) { {{ direction === 'asc' ? '▲' : '▼' }} }
        @else { ↕ }
      </span>
    </button>
  `,
  host: { class: 'th cursor-pointer select-none' },
})
export class SortableTh {
  @Input({ required: true }) field!: string;
  @Input() current: string | undefined;
  @Input() direction: 'asc' | 'desc' = 'asc';
  @Output() sort = new EventEmitter<{ field: string; direction: 'asc' | 'desc' }>();

  toggle() {
    const dir: 'asc' | 'desc' =
      this.current === this.field && this.direction === 'asc' ? 'desc' : 'asc';
    this.sort.emit({ field: this.field, direction: dir });
  }
}
