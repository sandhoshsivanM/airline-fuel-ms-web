import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AirlinesService } from '../../core/airlines.service';
import { ProvidersService } from '../../core/providers.service';
import { TransactionsService } from '../../core/transactions.service';
import { InvoicesService } from '../../core/invoices.service';
import { HealthService, HealthResponse } from '../../core/health.service';
import { AuthService } from '../../core/auth.service';
import { AirlineSummary, FuelTransaction, Invoice } from '../../core/models';

interface KpiCard { label: string; value: number | string; sub?: string; route?: string; icon: string; tone: string; }
interface CurrencyOutstanding { currencyCode: string; currencySymbol: string; total: number; count: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  template: `
    <header class="mb-6">
      <h1 class="text-2xl font-bold text-slate-900">Dashboard</h1>
      <p class="text-sm text-slate-500">Live operational overview — backend health, master counts, and recent activity.</p>
    </header>

    <!-- API health strip -->
    <div class="card p-4 mb-6 flex items-center gap-4 flex-wrap">
      <div class="flex items-center gap-2">
        @if (healthState() === 'up') {
          <span class="inline-flex items-center gap-2 text-emerald-700 font-semibold">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Backend live
          </span>
        } @else if (healthState() === 'down') {
          <span class="inline-flex items-center gap-2 text-red-700 font-semibold">
            <span class="w-2.5 h-2.5 rounded-full bg-red-500"></span>
            Backend unreachable
          </span>
        } @else {
          <span class="inline-flex items-center gap-2 text-slate-500">
            <span class="w-2.5 h-2.5 rounded-full bg-slate-400 animate-pulse"></span>
            Checking…
          </span>
        }
      </div>

      <div class="text-sm text-slate-500 flex flex-wrap gap-x-5 gap-y-1">
        <span><b class="text-slate-700">API:</b>
          <a class="text-indigo-600 hover:underline" [href]="health.apiBaseUrl" target="_blank" rel="noopener">{{ health.apiBaseUrl }}</a>
        </span>
        <span><b class="text-slate-700">Swagger:</b>
          <a class="text-indigo-600 hover:underline" [href]="health.swaggerUrl" target="_blank" rel="noopener">/swagger</a>
        </span>
        @if (lastChecked()) {
          <span class="text-slate-400">last checked {{ lastChecked() | date:'HH:mm:ss' }}</span>
        }
      </div>

      <button class="btn-ghost ml-auto" (click)="refresh()" [disabled]="loading()">
        {{ loading() ? 'Refreshing…' : '↻ Refresh' }}
      </button>
    </div>

    <!-- KPI cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      @for (k of kpis(); track k.label) {
        <a [routerLink]="k.route" class="card p-4 hover:shadow-md transition block">
          <div class="flex items-start justify-between">
            <div>
              <div class="text-xs uppercase tracking-wide text-slate-500">{{ k.label }}</div>
              <div class="text-3xl font-bold mt-1" [class]="k.tone">{{ k.value }}</div>
              @if (k.sub) { <div class="text-xs text-slate-500 mt-0.5">{{ k.sub }}</div> }
            </div>
            <div class="text-3xl opacity-70">{{ k.icon }}</div>
          </div>
        </a>
      }
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <!-- Outstanding by currency -->
      <div class="card p-5">
        <h3 class="text-base font-semibold text-slate-900 mb-3">Outstanding invoices by currency</h3>
        @if (outstanding().length === 0) {
          <div class="text-sm text-slate-400 italic">Nothing outstanding 🎉</div>
        } @else {
          <ul class="space-y-3">
            @for (o of outstanding(); track o.currencyCode) {
              <li class="flex items-baseline justify-between border-b border-slate-100 pb-2 last:border-0">
                <div>
                  <div class="text-2xl font-bold text-slate-800">{{ o.currencySymbol }}{{ o.total | number:'1.2-2' }}</div>
                  <div class="text-xs text-slate-500">{{ o.currencyCode }} · {{ o.count }} unpaid</div>
                </div>
                <a routerLink="/invoices" class="text-xs text-indigo-600 hover:underline">view →</a>
              </li>
            }
          </ul>
        }
      </div>

      <!-- Aircraft by passenger capacity (top 5) -->
      <div class="card p-5">
        <h3 class="text-base font-semibold text-slate-900 mb-3">Largest aircraft by passenger capacity</h3>
        @if (topAirlines().length === 0) {
          <div class="text-sm text-slate-400 italic">No data</div>
        } @else {
          <ul class="space-y-2">
            @for (a of topAirlines(); track a.airlineId) {
              <li class="text-sm">
                <div class="flex items-baseline justify-between">
                  <span class="font-medium">{{ a.airlineCode }} · {{ a.airlineName }}</span>
                  <span class="text-slate-500">{{ a.totalTransactions }} txns</span>
                </div>
                <div class="text-xs text-slate-500">total fueled: {{ a.totalFuelPurchasedLiters | number }} L</div>
              </li>
            }
          </ul>
        }
      </div>

      <!-- Quick links -->
      <div class="card p-5">
        <h3 class="text-base font-semibold text-slate-900 mb-3">Quick links</h3>
        <ul class="space-y-2 text-sm">
          <li><a routerLink="/transactions" class="text-indigo-600 hover:underline">+ New Fuel Transaction</a></li>
          <li><a routerLink="/invoices"     class="text-indigo-600 hover:underline">+ Create Invoice</a></li>
          <li><a routerLink="/airlines"     class="text-indigo-600 hover:underline">Manage Aircraft master</a></li>
          <li><a routerLink="/providers"    class="text-indigo-600 hover:underline">Manage Fuel Providers + Addresses</a></li>
          <li class="pt-2 border-t border-slate-100">
            <a [href]="health.swaggerUrl" target="_blank" rel="noopener" class="text-indigo-600 hover:underline">
              Open Swagger UI ↗
            </a>
          </li>
        </ul>
      </div>
    </div>

    <!-- Recent activity -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="card overflow-hidden">
        <div class="px-5 py-3 border-b flex items-center justify-between">
          <h3 class="text-base font-semibold text-slate-900">Recent fuel transactions</h3>
          <a routerLink="/transactions" class="text-xs text-indigo-600 hover:underline">view all →</a>
        </div>
        @if (recentTxns().length === 0) {
          <div class="p-5 text-sm text-slate-400 italic">No transactions yet.</div>
        } @else {
          <table class="w-full">
            <thead>
              <tr>
                <th class="th">Ref</th>
                <th class="th">Airline</th>
                <th class="th">Location</th>
                <th class="th text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              @for (t of recentTxns(); track t.id) {
                <tr class="hover:bg-slate-50">
                  <td class="td font-mono text-xs">{{ t.transactionRef }}</td>
                  <td class="td">{{ t.airlineCode }}</td>
                  <td class="td">{{ t.locationCity }}, {{ t.countryName }}</td>
                  <td class="td text-right font-semibold">{{ t.currencySymbol }}{{ t.totalAmount | number:'1.2-2' }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>

      <div class="card overflow-hidden">
        <div class="px-5 py-3 border-b flex items-center justify-between">
          <h3 class="text-base font-semibold text-slate-900">Recent invoices</h3>
          <a routerLink="/invoices" class="text-xs text-indigo-600 hover:underline">view all →</a>
        </div>
        @if (recentInvoices().length === 0) {
          <div class="p-5 text-sm text-slate-400 italic">No invoices yet.</div>
        } @else {
          <table class="w-full">
            <thead>
              <tr>
                <th class="th">Invoice</th>
                <th class="th text-right">Total</th>
                <th class="th">Status</th>
                <th class="th">Due</th>
              </tr>
            </thead>
            <tbody>
              @for (i of recentInvoices(); track i.id) {
                <tr class="hover:bg-slate-50">
                  <td class="td font-mono text-xs">{{ i.invoiceNumber }}</td>
                  <td class="td text-right font-semibold">{{ i.currencySymbol }}{{ i.totalAmount | number:'1.2-2' }}</td>
                  <td class="td">
                    @switch (i.status) {
                      @case ('Paid')    { <span class="badge-green">Paid</span> }
                      @case ('Overdue') { <span class="badge-red">Overdue {{ i.daysOverdue }}d</span> }
                      @default          { <span class="badge-amber">Unpaid</span> }
                    }
                  </td>
                  <td class="td text-xs">{{ i.dueDate | date:'yyyy-MM-dd' }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
})
export class DashboardPage implements OnInit {
  protected health = inject(HealthService);
  protected auth = inject(AuthService);
  private airlinesSvc  = inject(AirlinesService);
  private providersSvc = inject(ProvidersService);
  private txnsSvc      = inject(TransactionsService);
  private invoicesSvc  = inject(InvoicesService);

  protected loading = signal(true);
  protected healthState = signal<'pending' | 'up' | 'down'>('pending');
  protected lastChecked = signal<Date | null>(null);

  private airlinesTotal  = signal(0);
  private providersTotal = signal(0);
  private txnsTotal      = signal(0);
  private invoicesTotal  = signal(0);
  protected recentTxns     = signal<FuelTransaction[]>([]);
  protected recentInvoices = signal<Invoice[]>([]);
  protected outstanding    = signal<CurrencyOutstanding[]>([]);
  protected topAirlines    = signal<AirlineSummary[]>([]);

  protected kpis = computed<KpiCard[]>(() => [
    { label: 'Aircraft',     value: this.airlinesTotal(),  icon: '🛩', tone: 'text-indigo-700', route: '/airlines'     },
    { label: 'Providers',    value: this.providersTotal(), icon: '⛽', tone: 'text-amber-700',  route: '/providers'    },
    { label: 'Transactions', value: this.txnsTotal(),      icon: '🧾', tone: 'text-emerald-700', route: '/transactions'},
    { label: 'Invoices',     value: this.invoicesTotal(),  icon: '💵', tone: 'text-rose-700',   route: '/invoices'    },
  ]);

  ngOnInit() { this.refresh(); }

  refresh() {
    this.loading.set(true);
    this.healthState.set('pending');

    this.health.ping().subscribe({
      next: (_: HealthResponse) => { this.healthState.set('up'); this.lastChecked.set(new Date()); },
      error: () => { this.healthState.set('down'); this.lastChecked.set(new Date()); },
    });

    forkJoin({
      airlines:  this.airlinesSvc .list({ page: 1, pageSize: 1 }),
      providers: this.providersSvc.list({ page: 1, pageSize: 1 }),
      txns:      this.txnsSvc     .list({ page: 1, pageSize: 5, sortBy: 'id', sortDirection: 'desc' }),
      invoices:  this.invoicesSvc .list({ page: 1, pageSize: 5, sortBy: 'id', sortDirection: 'desc' }),
      // Pull a wider invoice slice for the "outstanding by currency" rollup
      invoicesAll: this.invoicesSvc.list({ page: 1, pageSize: 200, status: '' as any }),
      summary:   this.airlinesSvc .summary(),
    }).subscribe({
      next: r => {
        this.airlinesTotal .set(r.airlines.totalCount);
        this.providersTotal.set(r.providers.totalCount);
        this.txnsTotal     .set(r.txns.totalCount);
        this.invoicesTotal .set(r.invoices.totalCount);
        this.recentTxns    .set(r.txns.items);
        this.recentInvoices.set(r.invoices.items);

        // Outstanding rollup by currency
        const buckets = new Map<string, CurrencyOutstanding>();
        for (const i of r.invoicesAll.items) {
          if (i.status === 'Paid') continue;
          const key = i.currencyCode || '?';
          const b = buckets.get(key) ?? { currencyCode: key, currencySymbol: i.currencySymbol, total: 0, count: 0 };
          b.total += i.totalAmount;
          b.count += 1;
          buckets.set(key, b);
        }
        this.outstanding.set([...buckets.values()].sort((a, b) => b.total - a.total));

        // Top airlines by passenger capacity proxy — use summary's totalTransactions/fuel
        this.topAirlines.set(
          [...r.summary]
            .sort((a, b) => b.totalFuelPurchasedLiters - a.totalFuelPurchasedLiters)
            .slice(0, 5)
        );

        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
