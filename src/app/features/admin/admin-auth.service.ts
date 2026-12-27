import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../../core/http/api';

/**
 * ADMIN runs the shop. TAILOR is the manager's sign-in (the server's name for it is older than the word):
 * the manager follows the orders, gives garments to workers and records their progress, and sees no prices or customer details.
 */
export type StaffRole = 'ADMIN' | 'TAILOR';
export const STAFF_ROLE_LABEL: Record<StaffRole, string> = { ADMIN: 'Admin', TAILOR: 'Manager' };

export interface AdminProfile {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
}

/**
 * Staff session. The browser holds an HttpOnly cookie and the server keeps the session in its database, so it
 * survives a server restart; this service only knows who is signed in.
 */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly http = inject(HttpClient);
  private readonly state = signal<AdminProfile | null>(null);
  private checked = false;

  readonly profile = this.state.asReadonly();
  readonly signedIn = computed(() => this.state() !== null);
  readonly isAdmin = computed(() => this.state()?.role === 'ADMIN');

  /** Asks the server once whether a valid session already exists (for example after a page refresh). */
  async restore(): Promise<boolean> {
    if (!this.checked) {
      try {
        this.state.set(await firstValueFrom(this.http.get<AdminProfile>(apiUrl('/admin/auth/me'))));
      } catch {
        this.state.set(null);
      }
      this.checked = true;
    }
    return this.signedIn();
  }

  async login(email: string, password: string): Promise<void> {
    // Fetching the CSRF cookie first means the login request can carry its token.
    await firstValueFrom(this.http.get(apiUrl('/admin/auth/csrf'), { responseType: 'text' }));
    const profile = await firstValueFrom(this.http.post<AdminProfile>(apiUrl('/admin/auth/login'), { email, password }));
    this.state.set(profile);
    this.checked = true;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(apiUrl('/admin/auth/logout'), {}, { responseType: 'text' }));
    } finally {
      this.state.set(null);
    }
  }

  /** The current password is checked on the server. */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await firstValueFrom(this.http.put(apiUrl('/admin/auth/password'), { currentPassword, newPassword }, { responseType: 'text' }));
  }

  /** Signs this account out on every other browser and device; this one stays signed in. */
  async logoutOthers(): Promise<void> {
    await firstValueFrom(this.http.post(apiUrl('/admin/auth/logout-others'), {}, { responseType: 'text' }));
  }

  /** Called when any admin request comes back 401: the session ended. */
  expire(): void {
    this.state.set(null);
  }
}
