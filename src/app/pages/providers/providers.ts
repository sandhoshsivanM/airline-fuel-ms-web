import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProvidersService } from '../../core/providers.service';
import { AuthService } from '../../core/auth.service';
import {
  Country, FuelProvider, FuelProviderAddress, FuelProviderAddressCreate,
  FuelProviderCreate, FuelProviderQuery, PagedResult,
} from '../../core/models';
import { Pagination } from '../../shared/pagination';
import { SortableTh } from '../../shared/sortable-th';

interface ProviderForm {
  open: boolean;
  name: string; code: string; contactInfo: string;
  initialPrice: number | null;
  initialCountryId: number | null; addressLine1: string; city: string; postalCode: string;
  saving: boolean; error: string | null;
}

interface AddressForm {
  open: boolean; providerId: number | null; addressId: number | null; mode: 'create' | 'edit';
  countryId: number | null; addressLine1: string; city: string; postalCode: string;
  isHeadOffice: boolean; isActive: boolean;
  saving: boolean; error: string | null;
}

@Component({
  selector: 'app-providers',
  standalone: true,
  imports: [CommonModule, FormsModule, Pagination, SortableTh],
  template: `
    <header class="flex items-end justify-between mb-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Fuel Providers</h1>
        <p class="text-sm text-slate-500">Provider companies — each may operate in multiple countries via addresses.</p>
      </div>
      @if (auth.isAdmin()) {
        <button class="btn-primary" (click)="openCreate()">+ New Provider</button>
      }
    </header>

    <div class="card p-3 mb-4 flex gap-3 flex-wrap items-end">
      <div class="flex-1 min-w-[220px]">
        <label class="label-form">Search (name / code)</label>
        <input class="input" [(ngModel)]="query.search" (keyup.enter)="reload()" placeholder="HP, hindustan…" />
      </div>
      <div class="w-56">
        <label class="label-form">Country</label>
        <select class="input" [(ngModel)]="query.countryId" (change)="reload()">
          <option [ngValue]="undefined">All</option>
          @for (c of countries(); track c.id) {
            <option [ngValue]="c.id">{{ c.name }}</option>
          }
        </select>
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

    <div class="card overflow-hidden">
      <table class="w-full">
        <thead>
          <tr>
            <th class="th w-8"></th>
            <th appSort field="id"        [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">#</th>
            <th appSort field="name"      [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Name</th>
            <th appSort field="code"      [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Code</th>
            <th class="th">Operates in (countries)</th>
            <th class="th text-right">Price / L</th>
            <th appSort field="isActive"  [current]="query.sortBy" [direction]="query.sortDirection!" (sort)="onSort($event)">Status</th>
            @if (auth.isAdmin()) { <th class="th text-right">Actions</th> }
          </tr>
        </thead>
        <tbody>
          @if (loading()) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 8 : 7">Loading…</td></tr>
          } @else if (!page() || page()!.items.length === 0) {
            <tr><td class="td text-center text-slate-400 py-6" [attr.colspan]="auth.isAdmin() ? 8 : 7">No providers found</td></tr>
          } @else {
            @for (p of page()!.items; track p.id) {
              <tr class="hover:bg-slate-50">
                <td class="td">
                  <button class="text-slate-400 hover:text-slate-700" (click)="toggleExpand(p.id)">
                    {{ expanded() === p.id ? '▼' : '▶' }}
                  </button>
                </td>
                <td class="td">{{ p.id }}</td>
                <td class="td font-medium">{{ p.name }}</td>
                <td class="td"><span class="badge-slate">{{ p.code }}</span></td>
                <td class="td">
                  @for (cid of p.countryIds; track cid) {
                    <span class="badge-slate mr-1">{{ countryName(cid) }}</span>
                  }
                  @if (p.countryIds.length === 0) { <span class="text-slate-400 text-xs">— no addresses</span> }
                </td>
                <td class="td text-right">
                  {{ p.currentPricePerLiter !== null ? ('$' + p.currentPricePerLiter) : '—' }}
                </td>
                <td class="td">
                  @if (p.isActive) { <span class="badge-green">Active</span> }
                  @else { <span class="badge-slate">Inactive</span> }
                </td>
                @if (auth.isAdmin()) {
                  <td class="td text-right space-x-1">
                    <button class="btn-ghost"  (click)="toggleExpand(p.id)">Addresses</button>
                    <button class="btn-danger" (click)="remove(p)">Delete</button>
                  </td>
                }
              </tr>

              @if (expanded() === p.id) {
                <tr>
                  <td colspan="8" class="bg-slate-50 px-6 py-4 border-b border-slate-200">
                    <div class="flex items-center justify-between mb-2">
                      <h4 class="font-semibold text-slate-700">Addresses ({{ p.addresses.length }})</h4>
                      @if (auth.isAdmin()) {
                        <button class="btn-primary" (click)="openAddAddress(p.id)">+ Add address</button>
                      }
                    </div>
                    @if (p.addresses.length === 0) {
                      <div class="text-sm text-slate-500 italic">No addresses yet.</div>
                    } @else {
                      <table class="w-full bg-white rounded border border-slate-200">
                        <thead>
                          <tr>
                            <th class="th">Country</th>
                            <th class="th">City</th>
                            <th class="th">Address</th>
                            <th class="th">Postal</th>
                            <th class="th">HQ</th>
                            <th class="th">Active</th>
                            @if (auth.isAdmin()) { <th class="th text-right">Actions</th> }
                          </tr>
                        </thead>
                        <tbody>
                          @for (a of p.addresses; track a.id) {
                            <tr>
                              <td class="td">{{ a.countryName }}</td>
                              <td class="td">{{ a.city }}</td>
                              <td class="td">{{ a.addressLine1 }}</td>
                              <td class="td">{{ a.postalCode }}</td>
                              <td class="td">@if (a.isHeadOffice) { <span class="badge-amber">HQ</span> }</td>
                              <td class="td">
                                @if (a.isActive) { <span class="badge-green">Active</span> }
                                @else { <span class="badge-slate">Inactive</span> }
                              </td>
                              @if (auth.isAdmin()) {
                                <td class="td text-right space-x-1">
                                  <button class="btn-ghost"  (click)="openEditAddress(p.id, a)">Edit</button>
                                  <button class="btn-danger" (click)="removeAddress(p.id, a)">Delete</button>
                                </td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    }
                  </td>
                </tr>
              }
            }
          }
        </tbody>
      </table>
      <app-pagination [paged]="page()" [page]="query.page!" [pageSize]="query.pageSize!"
                      (pageChange)="onPageChange($event)" (pageSizeChange)="onPageSizeChange($event)" />
    </div>

    <!-- Provider create modal -->
    @if (providerForm().open) {
      <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="closeProviderForm()">
        <div class="card w-full max-w-xl" (click)="$event.stopPropagation()">
          <div class="px-5 py-3 border-b"><h3 class="text-lg font-semibold">New Fuel Provider</h3></div>
          <form (ngSubmit)="saveProvider()" class="p-5 space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <div class="col-span-2">
                <label class="label-form">Name</label>
                <input class="input" [(ngModel)]="providerForm().name" name="pname" required />
              </div>
              <div>
                <label class="label-form">Code (3 chars)</label>
                <input class="input" [(ngModel)]="providerForm().code" name="pcode" maxlength="3" required />
              </div>
              <div>
                <label class="label-form">Initial price / L (USD)</label>
                <input class="input" type="number" step="0.01" [(ngModel)]="providerForm().initialPrice" name="pprice" />
              </div>
              <div class="col-span-2">
                <label class="label-form">Contact info</label>
                <input class="input" [(ngModel)]="providerForm().contactInfo" name="pcontact" />
              </div>
            </div>

            <fieldset class="border rounded p-3">
              <legend class="text-xs font-semibold text-slate-600 px-1 uppercase">Initial head-office address (optional)</legend>
              <div class="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label class="label-form">Country</label>
                  <select class="input" [(ngModel)]="providerForm().initialCountryId" name="pcountry">
                    <option [ngValue]="null">— none —</option>
                    @for (c of countries(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                  </select>
                </div>
                <div>
                  <label class="label-form">City</label>
                  <input class="input" [(ngModel)]="providerForm().city" name="pcity" />
                </div>
                <div class="col-span-2">
                  <label class="label-form">Address line</label>
                  <input class="input" [(ngModel)]="providerForm().addressLine1" name="paddr" />
                </div>
                <div>
                  <label class="label-form">Postal code</label>
                  <input class="input" [(ngModel)]="providerForm().postalCode" name="ppostal" />
                </div>
              </div>
            </fieldset>

            @if (providerForm().error) {
              <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ providerForm().error }}</div>
            }

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost" (click)="closeProviderForm()">Cancel</button>
              <button type="submit" class="btn-primary" [disabled]="providerForm().saving">
                {{ providerForm().saving ? 'Saving…' : 'Create provider' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Address add/edit modal -->
    @if (addressForm().open) {
      <div class="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" (click)="closeAddressForm()">
        <div class="card w-full max-w-md" (click)="$event.stopPropagation()">
          <div class="px-5 py-3 border-b">
            <h3 class="text-lg font-semibold">{{ addressForm().mode === 'create' ? 'Add Address' : 'Edit Address' }}</h3>
          </div>
          <form (ngSubmit)="saveAddress()" class="p-5 space-y-3">
            <div>
              <label class="label-form">Country</label>
              <select class="input" [(ngModel)]="addressForm().countryId" name="acountry" required>
                <option [ngValue]="null" disabled>— select —</option>
                @for (c of countries(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
              </select>
            </div>
            <div>
              <label class="label-form">Address line</label>
              <input class="input" [(ngModel)]="addressForm().addressLine1" name="aaddr" required />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label-form">City</label>
                <input class="input" [(ngModel)]="addressForm().city" name="acity" required />
              </div>
              <div>
                <label class="label-form">Postal code</label>
                <input class="input" [(ngModel)]="addressForm().postalCode" name="apostal" />
              </div>
            </div>
            <label class="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" [(ngModel)]="addressForm().isHeadOffice" name="ahq" /> Head office (demotes any existing HQ)
            </label>
            @if (addressForm().mode === 'edit') {
              <label class="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" [(ngModel)]="addressForm().isActive" name="aactive" /> Active
              </label>
            }

            @if (addressForm().error) {
              <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ addressForm().error }}</div>
            }

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="btn-ghost" (click)="closeAddressForm()">Cancel</button>
              <button type="submit" class="btn-primary" [disabled]="addressForm().saving">
                {{ addressForm().saving ? 'Saving…' : 'Save' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ProvidersPage implements OnInit {
  private svc = inject(ProvidersService);
  protected auth = inject(AuthService);

  protected query: FuelProviderQuery = { page: 1, pageSize: 20, sortBy: 'id', sortDirection: 'asc' };
  protected page = signal<PagedResult<FuelProvider> | null>(null);
  protected loading = signal(false);
  protected countries = signal<Country[]>([]);
  protected expanded = signal<number | null>(null);
  protected providerForm = signal<ProviderForm>(this.blankProviderForm());
  protected addressForm  = signal<AddressForm>(this.blankAddressForm());

  ngOnInit() {
    this.svc.countries().subscribe(c => this.countries.set(c));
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
    this.query = { page: 1, pageSize: this.query.pageSize, sortBy: 'id', sortDirection: 'asc' };
    this.reload();
  }
  activeFilter() { return this.query.isActive === undefined ? '' : String(this.query.isActive); }
  setActiveFilter(v: string) { this.query.isActive = v === '' ? undefined : v === 'true'; this.query.page = 1; this.reload(); }
  countryName(id: number) { return this.countries().find(c => c.id === id)?.name ?? `#${id}`; }

  onSort(e: { field: string; direction: 'asc' | 'desc' }) {
    this.query.sortBy = e.field; this.query.sortDirection = e.direction; this.query.page = 1; this.reload();
  }
  onPageChange(p: number)     { this.query.page = p; this.reload(); }
  onPageSizeChange(s: number) { this.query.pageSize = s; this.query.page = 1; this.reload(); }
  toggleExpand(id: number)    { this.expanded.set(this.expanded() === id ? null : id); }

  // ---- Provider form ----
  openCreate() { this.providerForm.set({ ...this.blankProviderForm(), open: true }); }
  closeProviderForm() { this.providerForm.update(f => ({ ...f, open: false })); }
  saveProvider() {
    const f = this.providerForm();
    this.providerForm.update(s => ({ ...s, saving: true, error: null }));
    const dto: FuelProviderCreate = {
      name: f.name, code: f.code, contactInfo: f.contactInfo,
      initialPricePerLiter: f.initialPrice ?? null,
      initialAddress: f.initialCountryId
        ? { countryId: f.initialCountryId, addressLine1: f.addressLine1, city: f.city, postalCode: f.postalCode, isHeadOffice: true }
        : null,
    };
    this.svc.create(dto).subscribe({
      next: () => { this.closeProviderForm(); this.reload(); },
      error: e => this.providerForm.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Save failed' })),
    });
  }
  remove(p: FuelProvider) {
    if (!confirm(`Soft-delete provider "${p.name}"?`)) return;
    this.svc.remove(p.id).subscribe({ next: () => this.reload() });
  }

  // ---- Address form ----
  openAddAddress(providerId: number) {
    this.addressForm.set({ ...this.blankAddressForm(), open: true, providerId, mode: 'create' });
  }
  openEditAddress(providerId: number, a: FuelProviderAddress) {
    this.addressForm.set({
      open: true, providerId, addressId: a.id, mode: 'edit',
      countryId: a.countryId, addressLine1: a.addressLine1, city: a.city, postalCode: a.postalCode,
      isHeadOffice: a.isHeadOffice, isActive: a.isActive,
      saving: false, error: null,
    });
  }
  closeAddressForm() { this.addressForm.update(f => ({ ...f, open: false })); }
  saveAddress() {
    const f = this.addressForm();
    if (!f.providerId || !f.countryId) return;
    this.addressForm.update(s => ({ ...s, saving: true, error: null }));
    const dto: FuelProviderAddressCreate = {
      countryId: f.countryId, addressLine1: f.addressLine1, city: f.city, postalCode: f.postalCode, isHeadOffice: f.isHeadOffice,
    };
    const op$ = f.mode === 'create'
      ? this.svc.addAddress(f.providerId, dto)
      : this.svc.updateAddress(f.providerId, f.addressId!, { ...dto, isActive: f.isActive });
    op$.subscribe({
      next: () => { this.closeAddressForm(); this.reload(); },
      error: e => this.addressForm.update(s => ({ ...s, saving: false, error: e?.error?.message ?? 'Save failed' })),
    });
  }
  removeAddress(providerId: number, a: FuelProviderAddress) {
    if (!confirm(`Soft-delete address in ${a.city}?`)) return;
    this.svc.removeAddress(providerId, a.id).subscribe({ next: () => this.reload() });
  }

  private blankProviderForm(): ProviderForm {
    return {
      open: false,
      name: '', code: '', contactInfo: '', initialPrice: null,
      initialCountryId: null, addressLine1: '', city: '', postalCode: '',
      saving: false, error: null,
    };
  }
  private blankAddressForm(): AddressForm {
    return {
      open: false, providerId: null, addressId: null, mode: 'create',
      countryId: null, addressLine1: '', city: '', postalCode: '',
      isHeadOffice: false, isActive: true,
      saving: false, error: null,
    };
  }
}
