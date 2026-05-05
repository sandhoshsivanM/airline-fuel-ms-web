import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AirlinesService } from '../../core/airlines.service';
import { AuthService } from '../../core/auth.service';
import { Airline, AirlineCreate, AirlineQuery, AirlineUpdate, PagedResult } from '../../core/models';
import { Pagination } from '../../shared/pagination';
import { SortableTh } from '../../shared/sortable-th';

interface FormState {
  open: boolean; mode: 'create' | 'edit'; id: number | null;
  name: string; code: string; model: string;
  passengerCapacity: number; fuelTankCapacityLiters: number;
  country: string; isActive: boolean;
  saving: boolean; error: string | null;
}

@Component({
  selector: 'app-airlines',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination, SortableTh],
  template: `
    <header class="flex items-end justify-between mb-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Airlines / Aircraft</h1>
        <p class="text-sm text-slate-500">Master records for aircraft model, passenger capacity, and fuel tank capacity.</p>
      </div>
      @if (auth.isAdmin()) {
        <button class="btn-primary" (click)="openCreate()">+ New Aircraft</button>
      }
    </header>

    <!-- Filters -->
    <div class="card p-3 mb-4 flex gap-3 flex-wrap items-end">
      <div class="flex-1 min-w-[220px]">
        <label class="label-form">Search (name / code / model)</label>
        <input class="input" [(ngModel)]="query.search" (keyup.enter)="reload()" placeholder="A380, indigo, EK…" />
      </div>
      <div class="w-40">
        <label class="label-form">Country</label>
        <input class="input" [(ngModel)]="query.country" (keyup.enter)="reload()" placeholder="India / UAE / …" />
      </div>
      <div class="w-32">
        <label class="label-form">Status</label>
        <select class="input" [ngModel]="activeFilter()" (ngModelChange)="setActiveFilter($event)">
          <option value="">All</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>
      <button class="btn-primary" (click)="reload()">Apply</button>
      <button class="btn-ghost"   (click)="resetFilters()">Reset</button>
    </div>

    <!-- Table -->
    <div class="card overflow-hidden">
      <table class="w-full">
        <thead>
          <tr>
            <th appSort field="id"                  [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">#</th>
            <th appSort field="name"                [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Name</th>
            <th appSort field="code"                [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Code</th>
            <th appSort field="model"               [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Model</th>
            <th appSort field="passengerCapacity"   [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Passengers</th>
            <th appSort field="fuelTankCapacityLiters" [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Fuel Tank (L)</th>
            <th appSort field="country"             [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Country</th>
            <th class="th">Status</th>
            @if (auth.isAdmin()) { <th class="th text-right">Actions</th> }
          </tr>
        </thead>
        <tbody>
          @if (loading()) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 9 : 8">Loading…</td></tr>
          } @else if (!page() || page()!.items.length === 0) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 9 : 8">No airlines found</td></tr>
          } @else {
            @for (a of page()!.items; track a.id) {
              <tr class="hover:bg-slate-50">
                <td class="td">{{ a.id }}</td>
                <td class="td font-medium">{{ a.name }}</td>
                <td class="td"><span class="badge-slate">{{ a.code }}</span></td>
                <td class="td">{{ a.model }}</td>
                <td class="td text-right">{{ a.passengerCapacity }}</td>
                <td class="td text-right">{{ a.fuelTankCapacityLiters | number }}</td>
                <td class="td">{{ a.country }}</td>
                <td class="td">
                  @if (a.isActive) { <span class="badge-green">Active</span> }
                  @else { <span class="badge-slate">Inactive</span> }
                </td>
                @if (auth.isAdmin()) {
                  <td class="td text-right space-x-1">
                    <button class="btn-ghost" (click)="openEdit(a)">Edit</button>
                    <button class="btn-danger" (click)="remove(a)">Delete</button>
                  </td>
                }
              </tr>
            }
          }
        </tbody>
      </table>
      <app-pagination [paged]="page()" [page]="query.page!" [pageSize]="query.pageSize!"
                      (pageChange)="onPageChange($event)" (pageSizeChange)="onPageSizeChange($event)" />
    </div>

    <!-- Modal -->
    @if (form().open) {
      <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="closeForm()">
        <div class="card w-full max-w-lg" (click)="$event.stopPropagation()">
          <div class="px-5 py-3 border-b">
            <h3 class="text-lg font-semibold">{{ form().mode === 'create' ? 'New Aircraft' : 'Edit Aircraft' }}</h3>
          </div>
          <form (ngSubmit)="save()" class="p-5 space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <div class="col-span-2">
                <label class="label-form">Name</label>
                <input class="input" [(ngModel)]="form().name" name="name" required />
              </div>
              <div>
                <label class="label-form">Code</label>
                <input class="input" [(ngModel)]="form().code" name="code" maxlength="3" required [disabled]="form().mode==='edit'" />
              </div>
              <div>
                <label class="label-form">Country</label>
                <input class="input" [(ngModel)]="form().country" name="country" required />
              </div>
              <div class="col-span-2">
                <label class="label-form">Model</label>
                <input class="input" [(ngModel)]="form().model" name="model" placeholder="Boeing 737-800" required />
              </div>
              <div>
                <label class="label-form">Passenger capacity</label>
                <input class="input" type="number" [(ngModel)]="form().passengerCapacity" name="pax" min="1" required />
              </div>
              <div>
                <label class="label-form">Fuel tank capacity (L)</label>
                <input class="input" type="number" [(ngModel)]="form().fuelTankCapacityLiters" name="tank" min="1" required />
              </div>
              @if (form().mode === 'edit') {
                <label class="col-span-2 flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" [(ngModel)]="form().isActive" name="active" /> Active
                </label>
              }
            </div>

            @if (form().error) {
              <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ form().error }}</div>
            }

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost" (click)="closeForm()">Cancel</button>
              <button type="submit" class="btn-primary" [disabled]="form().saving">
                {{ form().saving ? 'Saving…' : 'Save' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AirlinesPage implements OnInit {
  private svc = inject(AirlinesService);
  protected auth = inject(AuthService);

  protected query: AirlineQuery = { page: 1, pageSize: 20, sortBy: 'id', sortDirection: 'asc' };
  protected page = signal<PagedResult<Airline> | null>(null);
  protected loading = signal(false);
  protected form = signal<FormState>(this.blankForm());

  ngOnInit() { this.reload(); }

  reload() {
    this.loading.set(true);
    this.svc.list(this.query).subscribe({
      next: r => { this.page.set(r); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  resetFilters() {
    this.query = { page: 1, pageSize: this.query.pageSize, sortBy: 'id', sortDirection: 'asc' };
    this.reload();
  }
  activeFilter() { return this.query.isActive === undefined ? '' : String(this.query.isActive); }
  setActiveFilter(v: string) {
    this.query.isActive = v === '' ? undefined : v === 'true';
    this.query.page = 1; this.reload();
  }

  onSort(e: { field: string; direction: 'asc' | 'desc' }) {
    this.query.sortBy = e.field; this.query.sortDirection = e.direction; this.query.page = 1; this.reload();
  }
  onPageChange(p: number)     { this.query.page = p; this.reload(); }
  onPageSizeChange(s: number) { this.query.pageSize = s; this.query.page = 1; this.reload(); }

  // ---- Form ----
  openCreate() {
    this.form.set({ ...this.blankForm(), open: true, mode: 'create' });
  }
  openEdit(a: Airline) {
    this.form.set({
      open: true, mode: 'edit', id: a.id,
      name: a.name, code: a.code, model: a.model,
      passengerCapacity: a.passengerCapacity, fuelTankCapacityLiters: a.fuelTankCapacityLiters,
      country: a.country, isActive: a.isActive,
      saving: false, error: null,
    });
  }
  closeForm() { this.form.update(f => ({ ...f, open: false })); }

  save() {
    const f = this.form();
    this.form.update(s => ({ ...s, saving: true, error: null }));
    if (f.mode === 'create') {
      const dto: AirlineCreate = {
        name: f.name, code: f.code, model: f.model,
        passengerCapacity: +f.passengerCapacity, fuelTankCapacityLiters: +f.fuelTankCapacityLiters,
        country: f.country,
      };
      this.svc.create(dto).subscribe({
        next: () => { this.closeForm(); this.reload(); },
        error: e => this.form.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Save failed' })),
      });
    } else {
      const dto: AirlineUpdate = {
        name: f.name, model: f.model,
        passengerCapacity: +f.passengerCapacity, fuelTankCapacityLiters: +f.fuelTankCapacityLiters,
        country: f.country, isActive: f.isActive,
      };
      this.svc.update(f.id!, dto).subscribe({
        next: () => { this.closeForm(); this.reload(); },
        error: e => this.form.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Save failed' })),
      });
    }
  }

  remove(a: Airline) {
    if (!confirm(`Soft-delete airline "${a.name}"?`)) return;
    this.svc.remove(a.id).subscribe({ next: () => this.reload() });
  }

  private blankForm(): FormState {
    return {
      open: false, mode: 'create', id: null,
      name: '', code: '', model: '',
      passengerCapacity: 0, fuelTankCapacityLiters: 0,
      country: '', isActive: true,
      saving: false, error: null,
    };
  }
}
