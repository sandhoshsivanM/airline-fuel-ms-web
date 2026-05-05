import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TransactionsService } from '../../core/transactions.service';
import { ProvidersService } from '../../core/providers.service';
import { AirlinesService } from '../../core/airlines.service';
import { AuthService } from '../../core/auth.service';
import {
  Airline, FuelProvider, FuelProviderAddress, FuelTransaction,
  FuelTransactionCreate, FuelTransactionQuery, PagedResult,
} from '../../core/models';
import { Pagination } from '../../shared/pagination';
import { SortableTh } from '../../shared/sortable-th';

interface TxnForm {
  open: boolean;
  airlineId: number | null;
  fuelProviderId: number | null;
  fuelProviderAddressId: number | null;
  quantityLiters: number | null;
  notes: string;
  generateInvoice: boolean;
  saving: boolean;
  error: string | null;
  createdRef: string | null;
}

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination, SortableTh, DatePipe],
  template: `
    <header class="flex items-end justify-between mb-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Fuel Transactions</h1>
        <p class="text-sm text-slate-500">
          Each transaction is bound to a specific provider <b>location</b> — that location's country determines the currency on the auto-generated invoice.
        </p>
      </div>
      <button class="btn-primary" (click)="openCreate()">+ New Transaction</button>
    </header>

    <div class="card p-3 mb-4 flex gap-3 flex-wrap items-end">
      <div class="flex-1 min-w-[180px]">
        <label class="label-form">Search (ref / notes)</label>
        <input class="input" [(ngModel)]="query.search" (keyup.enter)="reload()" placeholder="TXN-…" />
      </div>
      <div class="w-44">
        <label class="label-form">Airline</label>
        <select class="input" [(ngModel)]="query.airlineId" (change)="reload()">
          <option [ngValue]="undefined">All</option>
          @for (a of airlines(); track a.id) { <option [ngValue]="a.id">{{ a.name }}</option> }
        </select>
      </div>
      <div class="w-44">
        <label class="label-form">Provider</label>
        <select class="input" [(ngModel)]="query.fuelProviderId" (change)="reload()">
          <option [ngValue]="undefined">All</option>
          @for (p of providers(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
        </select>
      </div>
      <div class="w-36">
        <label class="label-form">Status</label>
        <select class="input" [(ngModel)]="query.status" (change)="reload()">
          <option value="">All</option>
          <option value="Completed">Completed</option>
          <option value="Pending">Pending</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>
      <div class="w-40">
        <label class="label-form">Invoiced?</label>
        <select class="input" [ngModel]="hasInvoiceFilter()" (ngModelChange)="setHasInvoice($event)">
          <option value="">All</option>
          <option value="true">With invoice</option>
          <option value="false">Without invoice</option>
        </select>
      </div>
      <button class="btn-primary" (click)="reload()">Apply</button>
      <button class="btn-ghost"   (click)="resetFilters()">Reset</button>
    </div>

    <div class="card overflow-hidden">
      <table class="w-full">
        <thead>
          <tr>
            <th appSort field="id"               [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">#</th>
            <th appSort field="transactionRef"   [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Ref</th>
            <th class="th">Airline</th>
            <th class="th">Provider</th>
            <th class="th">Location</th>
            <th appSort field="quantityLiters"   [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Liters</th>
            <th class="th text-right">Price/L</th>
            <th appSort field="totalAmount"      [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Total</th>
            <th appSort field="status"           [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Status</th>
            <th appSort field="transactionDate"  [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Date</th>
            <th class="th">Inv?</th>
          </tr>
        </thead>
        <tbody>
          @if (loading()) {
            <tr><td class="td text-center text-slate-400 py-6" colspan="11">Loading…</td></tr>
          } @else if (!page() || page()!.items.length === 0) {
            <tr><td class="td text-center text-slate-400 py-6" colspan="11">No transactions</td></tr>
          } @else {
            @for (t of page()!.items; track t.id) {
              <tr class="hover:bg-slate-50">
                <td class="td">{{ t.id }}</td>
                <td class="td font-mono text-xs">{{ t.transactionRef }}</td>
                <td class="td"><b>{{ t.airlineCode }}</b> · {{ t.airlineName }}</td>
                <td class="td">{{ t.fuelProviderName }}</td>
                <td class="td">
                  <div class="font-medium">{{ t.locationCity }}</div>
                  <div class="text-xs text-slate-500">{{ t.countryName }} · {{ t.currencyCode }}</div>
                </td>
                <td class="td text-right">{{ t.quantityLiters | number }}</td>
                <td class="td text-right">{{ t.currencySymbol }}{{ t.pricePerLiter | number:'1.2-4' }}</td>
                <td class="td text-right font-semibold">{{ t.currencySymbol }}{{ t.totalAmount | number:'1.2-2' }}</td>
                <td class="td">{{ t.status }}</td>
                <td class="td">{{ t.transactionDate | date:'yyyy-MM-dd HH:mm' }}</td>
                <td class="td">
                  @if (t.hasInvoice) { <span class="badge-green">✓</span> } @else { <span class="badge-amber">no</span> }
                </td>
              </tr>
            }
          }
        </tbody>
      </table>
      <app-pagination [paged]="page()" [page]="query.page!" [pageSize]="query.pageSize!"
                      (pageChange)="onPageChange($event)" (pageSizeChange)="onPageSizeChange($event)" />
    </div>

    <!-- Create modal -->
    @if (form().open) {
      <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="closeForm()">
        <div class="card w-full max-w-md" (click)="$event.stopPropagation()">
          <div class="px-5 py-3 border-b"><h3 class="text-lg font-semibold">New Fuel Transaction</h3></div>
          <form (ngSubmit)="save()" class="p-5 space-y-3">
            <div>
              <label class="label-form">Airline (aircraft)</label>
              <select class="input" [(ngModel)]="form().airlineId" name="aid" required>
                <option [ngValue]="null" disabled>— select —</option>
                @for (a of airlines(); track a.id) {
                  <option [ngValue]="a.id">{{ a.code }} · {{ a.name }} (tank {{ a.fuelTankCapacityLiters }}L)</option>
                }
              </select>
            </div>

            <div>
              <label class="label-form">Fuel provider</label>
              <select class="input" [(ngModel)]="form().fuelProviderId" name="fid"
                      (ngModelChange)="onProviderChange($event)" required>
                <option [ngValue]="null" disabled>— select —</option>
                @for (p of providers(); track p.id) {
                  <option [ngValue]="p.id">{{ p.code }} · {{ p.name }} ({{ p.currentPricePerLiter ? ('$' + p.currentPricePerLiter + '/L') : 'no price' }})</option>
                }
              </select>
            </div>

            @if (form().fuelProviderId) {
              <div>
                <label class="label-form">
                  Fueling location
                  <span class="text-slate-400 font-normal normal-case">— determines invoice currency</span>
                </label>
                <select class="input" [(ngModel)]="form().fuelProviderAddressId" name="addrId" required>
                  <option [ngValue]="null" disabled>— select location —</option>
                  @for (a of locationsForSelectedProvider(); track a.id) {
                    <option [ngValue]="a.id">
                      {{ a.city }}, {{ a.countryName }} · {{ a.currencyCode }} {{ a.currencySymbol }}
                      {{ a.isHeadOffice ? ' (HQ)' : '' }}
                    </option>
                  }
                </select>
                @if (locationsForSelectedProvider().length === 0) {
                  <div class="text-xs text-amber-600 mt-1">This provider has no active addresses — add one in the Providers screen first.</div>
                }
                @if (selectedAddress(); as a) {
                  <div class="text-xs text-slate-500 mt-1">
                    {{ a.addressLine1 }} · postal {{ a.postalCode || '—' }}
                  </div>
                }
              </div>
            }

            <div>
              <label class="label-form">Quantity (liters)</label>
              <input class="input" type="number" [(ngModel)]="form().quantityLiters" name="qty" min="1" required />
              @if (estimatedTotal(); as t) {
                <div class="text-xs text-slate-600 mt-1">
                  Estimated: <b>{{ t.symbol }}{{ t.amount | number:'1.2-2' }}</b>
                  ({{ form().quantityLiters }} × {{ t.symbol }}{{ t.price | number:'1.2-4' }}/L, in {{ t.code }})
                </div>
              }
            </div>

            <div>
              <label class="label-form">Notes (optional)</label>
              <textarea class="input" rows="2" [(ngModel)]="form().notes" name="notes"></textarea>
            </div>

            <label class="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" [(ngModel)]="form().generateInvoice" name="autoinv" />
              Auto-generate invoice immediately (uncheck to invoice later from Invoices screen)
            </label>

            @if (form().error) {
              <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ form().error }}</div>
            }
            @if (form().createdRef) {
              <div class="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded p-2">
                ✓ Transaction <b>{{ form().createdRef }}</b> created.
              </div>
            }

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost" (click)="closeForm()">Close</button>
              <button type="submit" class="btn-primary" [disabled]="form().saving">
                {{ form().saving ? 'Saving…' : 'Create transaction' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class TransactionsPage implements OnInit {
  private svc = inject(TransactionsService);
  private providersSvc = inject(ProvidersService);
  private airlinesSvc = inject(AirlinesService);
  protected auth = inject(AuthService);

  protected query: FuelTransactionQuery = { page: 1, pageSize: 20, sortBy: 'id', sortDirection: 'desc' };
  protected page = signal<PagedResult<FuelTransaction> | null>(null);
  protected loading = signal(false);
  protected airlines = signal<Airline[]>([]);
  protected providers = signal<FuelProvider[]>([]);
  protected form = signal<TxnForm>(this.blankForm());

  protected locationsForSelectedProvider = computed<FuelProviderAddress[]>(() => {
    const pid = this.form().fuelProviderId;
    if (!pid) return [];
    const p = this.providers().find(x => x.id === pid);
    return p?.addresses?.filter(a => a.isActive) ?? [];
  });

  protected selectedAddress = computed<FuelProviderAddress | null>(() => {
    const aid = this.form().fuelProviderAddressId;
    if (!aid) return null;
    return this.locationsForSelectedProvider().find(a => a.id === aid) ?? null;
  });

  protected estimatedTotal = computed(() => {
    const f = this.form();
    if (!f.fuelProviderId || !f.quantityLiters) return null;
    const p = this.providers().find(x => x.id === f.fuelProviderId);
    if (!p?.currentPricePerLiter) return null;
    const addr = this.selectedAddress();
    return {
      amount: (+f.quantityLiters) * p.currentPricePerLiter,
      price: p.currentPricePerLiter,
      symbol: addr?.currencySymbol ?? '$',
      code: addr?.currencyCode ?? 'USD',
    };
  });

  ngOnInit() {
    this.airlinesSvc.list({ page: 1, pageSize: 200, isActive: true }).subscribe(r => this.airlines.set(r.items));
    this.providersSvc.list({ page: 1, pageSize: 200, isActive: true }).subscribe(r => this.providers.set(r.items));
    this.reload();
  }

  reload() {
    this.loading.set(true);
    this.svc.list(this.query).subscribe({
      next: r => { this.page.set(r); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  resetFilters() {
    this.query = { page: 1, pageSize: this.query.pageSize, sortBy: 'id', sortDirection: 'desc' };
    this.reload();
  }
  hasInvoiceFilter() { return this.query.hasInvoice === undefined ? '' : String(this.query.hasInvoice); }
  setHasInvoice(v: string) { this.query.hasInvoice = v === '' ? undefined : v === 'true'; this.query.page = 1; this.reload(); }

  onSort(e: { field: string; direction: 'asc' | 'desc' }) {
    this.query.sortBy = e.field; this.query.sortDirection = e.direction; this.query.page = 1; this.reload();
  }
  onPageChange(p: number)     { this.query.page = p; this.reload(); }
  onPageSizeChange(s: number) { this.query.pageSize = s; this.query.page = 1; this.reload(); }

  openCreate() { this.form.set({ ...this.blankForm(), open: true }); }
  closeForm()  { this.form.update(f => ({ ...f, open: false })); }

  onProviderChange(_pid: number | null) {
    // When provider changes, reset the address selection.
    this.form.update(f => ({ ...f, fuelProviderAddressId: null }));
  }

  save() {
    const f = this.form();
    if (!f.airlineId || !f.fuelProviderId || !f.fuelProviderAddressId || !f.quantityLiters) return;
    this.form.update(s => ({ ...s, saving: true, error: null, createdRef: null }));
    const dto: FuelTransactionCreate = {
      airlineId: f.airlineId,
      fuelProviderId: f.fuelProviderId,
      fuelProviderAddressId: f.fuelProviderAddressId,
      quantityLiters: +f.quantityLiters,
      notes: f.notes || null,
      generateInvoice: f.generateInvoice,
    };
    this.svc.create(dto).subscribe({
      next: t => {
        this.form.update(s => ({ ...s, saving: false, createdRef: t.transactionRef }));
        this.reload();
      },
      error: e => this.form.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Create failed' })),
    });
  }

  private blankForm(): TxnForm {
    return {
      open: false, airlineId: null, fuelProviderId: null, fuelProviderAddressId: null,
      quantityLiters: null, notes: '', generateInvoice: true,
      saving: false, error: null, createdRef: null,
    };
  }
}
