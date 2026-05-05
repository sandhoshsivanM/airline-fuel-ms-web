import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SqlConsoleService, SqlQueryResult, TableInfo } from '../../core/sql-console.service';
import { AuthService } from '../../core/auth.service';

interface SampleQuery { label: string; sql: string; }

@Component({
  selector: 'app-sql-console',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <header class="mb-4 flex items-end justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">SQL Console</h1>
        <p class="text-sm text-slate-500">
          Run read-only SQL (SELECT / WITH) directly against the live database.
          Admin-only · 1000-row cap · 15s timeout.
          @if (result()?.provider) {
            <span class="ml-2 badge-slate">{{ result()!.provider }}</span>
          }
        </p>
      </div>
    </header>

    @if (!auth.isAdmin()) {
      <div class="card p-6 text-center">
        <div class="text-amber-700 font-semibold">Admin role required to use the SQL console.</div>
        <p class="text-sm text-slate-500 mt-2">Sign in as an Admin user to query the database.</p>
      </div>
    } @else {
      <div class="grid grid-cols-12 gap-4">
        <!-- Schema sidebar -->
        <aside class="col-span-12 lg:col-span-3 card p-3 max-h-[80vh] overflow-y-auto">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Schema</h3>
          @if (loadingSchema()) {
            <div class="text-sm text-slate-400">Loading…</div>
          } @else if (tables().length === 0) {
            <div class="text-sm text-slate-400">No tables.</div>
          } @else {
            @for (t of tables(); track t.tableName) {
              <details class="mb-1">
                <summary class="cursor-pointer text-sm font-medium text-slate-800 hover:text-indigo-700"
                         (click)="$event.stopPropagation()">
                  <span (click)="insertTable(t.tableName)" class="inline-flex items-center gap-1">
                    📋 {{ t.tableName }}
                  </span>
                </summary>
                <ul class="ml-4 mt-1 text-xs text-slate-600 space-y-0.5">
                  @for (c of t.columns; track c.name) {
                    <li class="flex justify-between gap-2 hover:text-indigo-700 cursor-pointer"
                        (click)="insertColumn(t.tableName, c.name)">
                      <span>{{ c.name }}</span>
                      <span class="text-slate-400">{{ c.type }}{{ c.nullable ? '?' : '' }}</span>
                    </li>
                  }
                </ul>
              </details>
            }
          }
        </aside>

        <!-- Editor + samples + results -->
        <div class="col-span-12 lg:col-span-9 space-y-3">
          <!-- Sample queries -->
          <div class="card p-3">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Sample queries (click to load)</div>
            <div class="flex flex-wrap gap-2">
              @for (s of samples; track s.label) {
                <button class="btn-ghost text-xs" (click)="loadSample(s)">{{ s.label }}</button>
              }
            </div>
          </div>

          <!-- Editor -->
          <div class="card overflow-hidden">
            <div class="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
              <div class="text-xs text-slate-500">
                Press <kbd class="px-1 py-0.5 bg-slate-100 rounded text-[10px]">⌘ + Enter</kbd> or click Run
              </div>
              <div class="flex items-center gap-2">
                <button class="btn-ghost" (click)="clearAll()">Clear</button>
                <button class="btn-primary" (click)="run()" [disabled]="running() || !query.trim()">
                  {{ running() ? 'Running…' : '▶ Run' }}
                </button>
              </div>
            </div>
            <textarea
              #editor
              class="w-full h-48 p-3 font-mono text-sm bg-slate-50 focus:outline-none resize-y"
              spellcheck="false"
              [(ngModel)]="query"
              (keydown)="onKeydown($event)"
              placeholder="SELECT * FROM ..."></textarea>
          </div>

          <!-- Results -->
          @if (result(); as r) {
            <div class="card overflow-hidden">
              <div class="px-3 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
                @if (r.success) {
                  <span class="text-emerald-700">
                    ✓ {{ r.rowCount }} row{{ r.rowCount === 1 ? '' : 's' }} ·
                    {{ r.elapsedMs }}ms · {{ r.provider }}
                  </span>
                } @else {
                  <span class="text-red-700">✗ Query failed</span>
                }
                @if (r.success && r.rowCount === 1000) {
                  <span class="text-amber-600">⚠ Result was capped at 1000 rows</span>
                }
              </div>

              @if (!r.success) {
                <pre class="p-3 text-sm text-red-700 bg-red-50 whitespace-pre-wrap">{{ r.error }}</pre>
              } @else if (r.rowCount === 0) {
                <div class="p-6 text-center text-sm text-slate-400 italic">No rows returned.</div>
              } @else {
                <div class="overflow-auto max-h-[60vh]">
                  <table class="w-full text-sm">
                    <thead class="sticky top-0 bg-slate-50">
                      <tr>
                        @for (col of r.columns; track col) { <th class="th">{{ col }}</th> }
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of r.rows; track $index) {
                        <tr class="hover:bg-slate-50">
                          @for (cell of row; track $index) {
                            <td class="td">
                              @if (cell === null) {
                                <span class="text-slate-300 italic text-xs">NULL</span>
                              } @else {
                                {{ formatCell(cell) }}
                              }
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class SqlConsolePage implements OnInit {
  protected auth = inject(AuthService);
  private svc = inject(SqlConsoleService);

  protected query = `SELECT "Id", "Code", "Name", "Model", "PassengerCapacity", "FuelTankCapacityLiters"
FROM "Airlines";`;

  protected running = signal(false);
  protected loadingSchema = signal(true);
  protected result = signal<SqlQueryResult | null>(null);
  protected tables = signal<TableInfo[]>([]);

  // Samples — work on BOTH SQLite and Postgres (we use double-quoted identifiers
  // which Postgres requires; SQLite tolerates them too).
  protected samples: SampleQuery[] = [
    {
      label: '📊 All seeded airlines',
      sql: `SELECT "Id", "Code", "Name", "Model", "PassengerCapacity", "FuelTankCapacityLiters"
FROM "Airlines";`
    },
    {
      label: '🌍 Countries with currency',
      sql: `SELECT "Id", "Name", "Code", "CurrencyCode", "CurrencySymbol"
FROM "Countries";`
    },
    {
      label: '⛽ Provider locations across countries',
      sql: `SELECT fp."Code", fp."Name", c."Name" AS country,
       c."CurrencyCode", a."City", a."AddressLine1", a."IsHeadOffice"
FROM "FuelProviders" fp
JOIN "FuelProviderAddresses" a ON a."FuelProviderId" = fp."Id"
JOIN "Countries" c             ON c."Id"             = a."CountryId"
ORDER BY fp."Id", a."IsHeadOffice" DESC;`
    },
    {
      label: '🇮🇳 Providers operating in India',
      sql: `SELECT DISTINCT fp."Code", fp."Name"
FROM "FuelProviders" fp
JOIN "FuelProviderAddresses" a ON a."FuelProviderId" = fp."Id"
JOIN "Countries" c             ON c."Id"             = a."CountryId"
WHERE c."Code" = 'IN';`
    },
    {
      label: '🧾 Fuel transactions with location & currency',
      sql: `SELECT t."TransactionRef", al."Code" AS airline,
       fp."Name" AS provider, a."City",
       c."CurrencyCode", t."QuantityLiters",
       t."PricePerLiter", (t."QuantityLiters" * t."PricePerLiter") AS subtotal,
       t."Status"
FROM "FuelTransactions" t
JOIN "Airlines" al ON al."Id" = t."AirlineId"
JOIN "FuelProviders" fp ON fp."Id" = t."FuelProviderId"
JOIN "FuelProviderAddresses" a ON a."Id" = t."FuelProviderAddressId"
JOIN "Countries" c ON c."Id" = a."CountryId"
ORDER BY t."Id" DESC;`
    },
    {
      label: '💵 Outstanding invoices by currency',
      sql: `SELECT c."CurrencyCode", c."CurrencySymbol",
       COUNT(*) AS unpaid_count,
       SUM(i."TotalAmount") AS amount_due
FROM "Invoices" i
JOIN "FuelTransactions" t      ON t."Id" = i."FuelTransactionId"
JOIN "FuelProviderAddresses" a ON a."Id" = t."FuelProviderAddressId"
JOIN "Countries" c             ON c."Id" = a."CountryId"
WHERE i."Status" != 'Paid'
GROUP BY c."CurrencyCode", c."CurrencySymbol";`
    },
    {
      label: '⏰ Invoices with auto-overdue computed in SQL',
      sql: `SELECT i."InvoiceNumber", al."Name" AS airline,
       i."TotalAmount", i."Status" AS stored_status,
       CASE
         WHEN i."Status" = 'Paid' THEN 'Paid'
         WHEN i."DueDate" < CURRENT_TIMESTAMP THEN 'Overdue'
         ELSE 'Unpaid'
       END AS effective_status,
       i."DueDate"
FROM "Invoices" i
JOIN "Airlines" al ON al."Id" = i."AirlineId"
ORDER BY i."Id" DESC;`
    },
    {
      label: '👥 List all tables',
      sql: `SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;`
    },
  ];

  ngOnInit() {
    if (!this.auth.isAdmin()) return;
    this.loadingSchema.set(true);
    this.svc.schema().subscribe({
      next: t => { this.tables.set(t); this.loadingSchema.set(false); },
      error: () => this.loadingSchema.set(false),
    });
  }

  run() {
    if (!this.query.trim() || this.running()) return;
    this.running.set(true);
    this.result.set(null);
    this.svc.run(this.query).subscribe({
      next: r => { this.result.set(r); this.running.set(false); },
      error: e => {
        this.result.set({
          success: false, provider: '?', elapsedMs: 0, rowCount: 0,
          columns: [], rows: [], error: e?.error?.message ?? e?.message ?? 'Request failed',
        });
        this.running.set(false);
      },
    });
  }

  loadSample(s: SampleQuery) { this.query = s.sql; this.result.set(null); }
  clearAll() { this.query = ''; this.result.set(null); }
  insertTable(name: string)  { this.query = `SELECT * FROM "${name}" LIMIT 100;`; this.result.set(null); }
  insertColumn(table: string, col: string) {
    this.query = `SELECT "${col}" FROM "${table}" LIMIT 100;`;
    this.result.set(null);
  }

  onKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); this.run(); }
  }

  formatCell(v: any): string {
    if (v === true) return 'true';
    if (v === false) return 'false';
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toString();
    if (v instanceof Date) return v.toISOString();
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.replace('T', ' ').slice(0, 19);
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }
}
