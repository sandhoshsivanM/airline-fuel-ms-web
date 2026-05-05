import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PagedResult } from '../core/models';

@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    <div class="flex items-center justify-between px-3 py-2 text-sm text-slate-600 bg-slate-50 border-t border-slate-200">
      <div>
        @if (paged) {
          Showing
          <b>{{ rangeStart }}</b>–<b>{{ rangeEnd }}</b>
          of <b>{{ paged.totalCount }}</b>
        }
      </div>
      <div class="flex items-center gap-2">
        <button class="btn-ghost" (click)="go(1)"            [disabled]="!paged?.hasPreviousPage">«</button>
        <button class="btn-ghost" (click)="go(page - 1)"     [disabled]="!paged?.hasPreviousPage">‹</button>
        <span>Page <b>{{ page }}</b> / {{ paged?.totalPages || 1 }}</span>
        <button class="btn-ghost" (click)="go(page + 1)"     [disabled]="!paged?.hasNextPage">›</button>
        <button class="btn-ghost" (click)="go(paged?.totalPages || 1)" [disabled]="!paged?.hasNextPage">»</button>

        <select class="input w-auto ml-3" [value]="pageSize" (change)="onPageSize($event)">
          @for (s of [10, 20, 50, 100]; track s) {
            <option [value]="s">{{ s }} / page</option>
          }
        </select>
      </div>
    </div>
  `,
})
export class Pagination<T> {
  @Input() paged: PagedResult<T> | null = null;
  @Input() page = 1;
  @Input() pageSize = 20;
  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  get rangeStart() { return ((this.page - 1) * this.pageSize) + 1; }
  get rangeEnd()   { return Math.min(this.page * this.pageSize, this.paged?.totalCount ?? 0); }

  go(p: number) {
    if (!this.paged) return;
    if (p < 1 || p > this.paged.totalPages) return;
    if (p === this.page) return;
    this.pageChange.emit(p);
  }
  onPageSize(e: Event) {
    const v = +(e.target as HTMLSelectElement).value;
    this.pageSizeChange.emit(v);
  }
}
