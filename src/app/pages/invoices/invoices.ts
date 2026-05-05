import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InvoicesService } from '../../core/invoices.service';
import { AirlinesService } from '../../core/airlines.service';
import { ProvidersService } from '../../core/providers.service';
import { TransactionsService } from '../../core/transactions.service';
import { AuthService } from '../../core/auth.service';
import {
  Airline, FuelProvider, FuelTransaction, Invoice, InvoiceQuery, PagedResult,
} from '../../core/models';
import { Pagination } from '../../shared/pagination';
import { SortableTh } from '../../shared/sortable-th';

interface CreateForm {
  open: boolean;
  fuelTransactionId: number | null;
  dueDate: string;        // yyyy-MM-dd or ''
  saving: boolean;
  error: string | null;
}

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination, SortableTh, DatePipe],
  template: `
    <header class="flex items-end justify-between mb-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Invoices</h1>
        <p class="text-sm text-slate-500">
          Auto-generated against fuel transactions, in the currency of the fueling location.
          <span class="text-slate-400">Status auto-flips to <b>Overdue</b> once past due date.</span>
        </p>
      </div>
      @if (auth.isAdmin()) {
        <button class="btn-primary" (click)="openCreate()">+ Create Invoice</button>
      }
    </header>

    <div class="card p-3 mb-4 flex gap-3 flex-wrap items-end">
      <div class="flex-1 min-w-[180px]">
        <label class="label-form">Search (invoice #)</label>
        <input class="input" [(ngModel)]="query.search" (keyup.enter)="reload()" placeholder="INV-…" />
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
          <option value="Unpaid">Unpaid (current)</option>
          <option value="Overdue">Overdue (past due)</option>
          <option value="Paid">Paid</option>
        </select>
      </div>
      <button class="btn-primary" (click)="reload()">Apply</button>
      <button class="btn-ghost"   (click)="resetFilters()">Reset</button>
    </div>

    <div class="card overflow-hidden">
      <table class="w-full">
        <thead>
          <tr>
            <th appSort field="id"             [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">#</th>
            <th appSort field="invoiceNumber"  [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Invoice #</th>
            <th class="th">Airline</th>
            <th class="th">Provider</th>
            <th class="th">Country</th>
            <th class="th">Txn Ref</th>
            <th appSort field="amount"         [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Amount</th>
            <th class="th text-right">Tax</th>
            <th appSort field="totalAmount"    [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)" class="text-right">Total</th>
            <th appSort field="status"         [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Status</th>
            <th appSort field="dueDate"        [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Due</th>
            @if (auth.isAdmin()) { <th class="th text-right">Actions</th> }
          </tr>
        </thead>
        <tbody>
          @if (loading()) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 12 : 11">Loading…</td></tr>
          } @else if (!page() || page()!.items.length === 0) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 12 : 11">No invoices</td></tr>
          } @else {
            @for (i of page()!.items; track i.id) {
              <tr class="hover:bg-slate-50">
                <td class="td">{{ i.id }}</td>
                <td class="td font-mono text-xs">{{ i.invoiceNumber }}</td>
                <td class="td">{{ i.airlineName }}</td>
                <td class="td">{{ i.fuelProviderName }}</td>
                <td class="td">{{ i.countryName }} <span class="text-xs text-slate-500">({{ i.currencyCode }})</span></td>
                <td class="td font-mono text-xs">{{ i.transactionRef }}</td>
                <td class="td text-right">{{ i.currencySymbol }}{{ i.amount | number:'1.2-2' }}</td>
                <td class="td text-right text-slate-500">{{ i.currencySymbol }}{{ i.taxAmount | number:'1.2-2' }}</td>
                <td class="td text-right font-semibold">{{ i.currencySymbol }}{{ i.totalAmount | number:'1.2-2' }}</td>
                <td class="td">
                  @switch (i.status) {
                    @case ('Paid') { <span class="badge-green">Paid</span> }
                    @case ('Overdue') {
                      <span class="badge-red">Overdue</span>
                      @if (i.daysOverdue > 0) { <span class="text-xs text-red-600 ml-1">{{ i.daysOverdue }}d</span> }
                    }
                    @default { <span class="badge-amber">Unpaid</span> }
                  }
                </td>
                <td class="td">{{ i.dueDate | date:'yyyy-MM-dd' }}</td>
                @if (auth.isAdmin()) {
                  <td class="td text-right space-x-1">
                    @if (i.storedStatus !== 'Paid')    { <button class="btn-primary" (click)="setStatus(i, 'Paid')">Mark Paid</button> }
                    @if (i.storedStatus !== 'Overdue') { <button class="btn-ghost"   (click)="setStatus(i, 'Overdue')">Overdue</button> }
                    @if (i.storedStatus !== 'Unpaid')  { <button class="btn-ghost"   (click)="setStatus(i, 'Unpaid')">Unpaid</button> }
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

    <!-- Create Invoice modal -->
    @if (form().open) {
      <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="closeForm()">
        <div class="card w-full max-w-xl" (click)="$event.stopPropagation()">
          <div class="px-5 py-3 border-b">
            <h3 class="text-lg font-semibold">Create Invoice</h3>
            <p class="text-xs text-slate-500 mt-0.5">Pick a transaction that doesn't have an invoice yet.</p>
          </div>
          <form (ngSubmit)="save()" class="p-5 space-y-3">
            <div>
              <label class="label-form">Transaction (without invoice)</label>
              @if (loadingCandidates()) {
                <div class="text-sm text-slate-400">Loading…</div>
              } @else if (candidates().length === 0) {
                <div class="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded p-2">
                  No transactions are awaiting invoicing. Create one with “Auto-generate invoice” unchecked first.
                </div>
              } @else {
                <select class="input" [(ngModel)]="form().fuelTransactionId" name="txnId" required>
                  <option [ngValue]="null" disabled>— select —</option>
                  @for (t of candidates(); track t.id) {
                    <option [ngValue]="t.id">
                      {{ t.transactionRef }} · {{ t.airlineCode }}@{{ t.locationCity }}
                      · {{ t.quantityLiters }}L · {{ t.currencySymbol }}{{ t.totalAmount }}
                    </option>
                  }
                </select>

                @if (selectedTxn(); as t) {
                  <div class="mt-2 p-3 bg-slate-50 rounded border border-slate-200 text-sm space-y-1">
                    <div><span class="text-slate-500">Airline:</span> <b>{{ t.airlineCode }}</b> {{ t.airlineName }}</div>
                    <div><span class="text-slate-500">Provider:</span> {{ t.fuelProviderName }}</div>
                    <div><span class="text-slate-500">Location:</span> {{ t.locationCity }}, {{ t.countryName }} <span class="text-xs">({{ t.currencyCode }})</span></div>
                    <div><span class="text-slate-500">Quantity:</span> {{ t.quantityLiters }}L × {{ t.currencySymbol }}{{ t.pricePerLiter | number:'1.2-4' }}/L</div>
                    <div class="border-t pt-1 mt-1">
                      <span class="text-slate-500">Subtotal:</span> {{ t.currencySymbol }}{{ t.totalAmount | number:'1.2-2' }}
                      <span class="text-slate-400">+ 18% GST</span>
                      → Total: <b>{{ t.currencySymbol }}{{ (t.totalAmount * 1.18) | number:'1.2-2' }}</b>
                    </div>
                  </div>
                }
              }
            </div>

            <div>
              <label class="label-form">Due date <span class="text-slate-400 normal-case">(optional — defaults to 30 days)</span></label>
              <input class="input" type="date" [(ngModel)]="form().dueDate" name="due" />
            </div>

            @if (form().error) {
              <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ form().error }}</div>
            }

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost" (click)="closeForm()">Cancel</button>
              <button type="submit" class="btn-primary"
                      [disabled]="form().saving || !form().fuelTransactionId">
                {{ form().saving ? 'Creating…' : 'Create invoice' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class InvoicesPage implements OnInit {
  private svc = inject(InvoicesService);
  private airlinesSvc = inject(AirlinesService);
  private providersSvc = inject(ProvidersService);
  private txnsSvc = inject(TransactionsService);
  protected auth = inject(AuthService);

  protected query: InvoiceQuery = { page: 1, pageSize: 20, sortBy: 'id', sortDirection: 'desc' };
  protected page = signal<PagedResult<Invoice> | null>(null);
  protected loading = signal(false);
  protected airlines = signal<Airline[]>([]);
  protected providers = signal<FuelProvider[]>([]);

  protected form = signal<CreateForm>(this.blankForm());
  protected candidates = signal<FuelTransaction[]>([]);
  protected loadingCandidates = signal(false);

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
  onSort(e: { field: string; direction: 'asc' | 'desc' }) {
    this.query.sortBy = e.field; this.query.sortDirection = e.direction; this.query.page = 1; this.reload();
  }
  onPageChange(p: number)     { this.query.page = p; this.reload(); }
  onPageSizeChange(s: number) { this.query.pageSize = s; this.query.page = 1; this.reload(); }

  setStatus(i: Invoice, status: string) {
    this.svc.updateStatus(i.id, status).subscribe({ next: () => this.reload() });
  }

  // ---- Create Invoice modal ----
  openCreate() {
    this.form.set({ ...this.blankForm(), open: true });
    this.loadCandidates();
  }
  closeForm() { this.form.update(f => ({ ...f, open: false })); }

  loadCandidates() {
    this.loadingCandidates.set(true);
    this.txnsSvc.list({ page: 1, pageSize: 100, hasInvoice: false, sortBy: 'id', sortDirection: 'desc' })
      .subscribe({
        next: r => { this.candidates.set(r.items); this.loadingCandidates.set(false); },
        error: () => this.loadingCandidates.set(false),
      });
  }

  selectedTxn(): FuelTransaction | null {
    const id = this.form().fuelTransactionId;
    return id ? this.candidates().find(t => t.id === id) ?? null : null;
  }

  save() {
    const f = this.form();
    if (!f.fuelTransactionId) return;
    this.form.update(s => ({ ...s, saving: true, error: null }));
    const due = f.dueDate ? new Date(f.dueDate).toISOString() : null;
    this.svc.create({ fuelTransactionId: f.fuelTransactionId, dueDate: due }).subscribe({
      next: () => { this.closeForm(); this.reload(); },
      error: e => this.form.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Create failed' })),
    });
  }

  private blankForm(): CreateForm {
    return { open: false, fuelTransactionId: null, dueDate: '', saving: false, error: null };
  }
}
