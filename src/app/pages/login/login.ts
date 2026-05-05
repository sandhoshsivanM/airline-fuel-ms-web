import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-700 p-4">
      <div class="card w-full max-w-md p-8">
        <div class="text-center mb-6">
          <div class="text-3xl mb-1">✈️</div>
          <h1 class="text-2xl font-bold text-slate-900">Airline Fuel MS</h1>
          <p class="text-sm text-slate-500">Sign in to continue</p>
        </div>

        <form (ngSubmit)="onSubmit()" #f="ngForm" class="space-y-4">
          <div>
            <label class="label-form">Username</label>
            <input class="input" name="username" [(ngModel)]="username" required autofocus />
          </div>
          <div>
            <label class="label-form">Password</label>
            <input class="input" name="password" type="password" [(ngModel)]="password" required />
          </div>

          @if (error()) {
            <div class="bg-red-50 border border-red-200 text-red-700 text-sm rounded p-2">{{ error() }}</div>
          }

          <button class="btn-primary w-full" type="submit" [disabled]="loading() || !f.valid">
            {{ loading() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>

        <div class="mt-6 text-xs text-slate-500 border-t pt-4">
          <p class="font-semibold mb-1">Seeded credentials:</p>
          <code class="block">admin / Admin&#64;123 &nbsp;(Admin)</code>
          <code class="block">user1 / User&#64;123 &nbsp;(NormalUser)</code>
        </div>
      </div>
    </div>
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = 'admin';
  password = 'Admin@123';
  loading  = signal(false);
  error    = signal<string | null>(null);

  onSubmit() {
    this.loading.set(true);
    this.error.set(null);
    this.auth.login({ username: this.username, password: this.password }).subscribe({
      next: () => { this.loading.set(false); this.router.navigate(['/']); },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Login failed — check credentials');
      },
    });
  }
}
