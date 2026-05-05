import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="flex h-screen overflow-hidden">
      <!-- Sidebar -->
      <aside class="w-60 shrink-0 bg-slate-900 text-slate-200 flex flex-col">
        <div class="px-4 py-4 border-b border-slate-800">
          <div class="text-lg font-bold text-white">✈️ Airline Fuel MS</div>
          <div class="text-xs text-slate-400 mt-0.5">Operations console</div>
        </div>

        <nav class="flex-1 py-3">
          @for (link of links; track link.path) {
            <a [routerLink]="link.path"
               routerLinkActive="bg-indigo-600 text-white"
               [routerLinkActiveOptions]="{ exact: false }"
               class="flex items-center px-4 py-2 text-sm hover:bg-slate-800 hover:text-white transition">
              <span class="mr-3 w-5 text-center">{{ link.icon }}</span>{{ link.label }}
            </a>
          }
        </nav>

        <div class="px-4 py-3 border-t border-slate-800 text-sm">
          <div class="font-medium text-white">{{ auth.username() }}</div>
          <div class="text-xs text-slate-400 mb-2">{{ auth.role() }}</div>
          <button class="btn-ghost w-full" (click)="logout()">Sign out</button>
        </div>
      </aside>

      <!-- Main -->
      <main class="flex-1 overflow-auto">
        <div class="p-6 max-w-[1600px] mx-auto">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class Shell {
  protected auth = inject(AuthService);
  private router = inject(Router);

  protected links = [
    { path: '/dashboard',    label: 'Dashboard',           icon: '📊' },
    { path: '/airlines',     label: 'Airlines / Aircraft', icon: '🛩' },
    { path: '/providers',    label: 'Fuel Providers',      icon: '⛽' },
    { path: '/transactions', label: 'Fuel Transactions',   icon: '🧾' },
    { path: '/invoices',     label: 'Invoices',            icon: '💵' },
    { path: '/sql',          label: 'SQL Console',         icon: '🗄️' },
  ];

  logout() { this.auth.logout(); this.router.navigate(['/login']); }
}
