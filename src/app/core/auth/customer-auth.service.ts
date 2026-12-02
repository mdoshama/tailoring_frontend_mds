import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';

export interface CustomerProfile {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
}

/**
 * Customer session. Sign-in is by a one-time code sent to the customer's email: there is no password.
 * The browser holds an HttpOnly cookie; this service only knows who is signed in.
 */
@Injectable({ providedIn: 'root' })
export class CustomerAuthService {
  private readonly http = inject(HttpClient);
  private readonly state = signal<CustomerProfile | null>(null);
  private checking: Promise<boolean> | null = null;

  readonly profile = this.state.asReadonly();
  readonly signedIn = computed(() => this.state() !== null);
  /** Up to two letters for the account badge in the header. */
  readonly initials = computed(() => {
    const p = this.state();
    if (!p) {
      return '';
    }
    const words = (p.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    return (words.length ? words.slice(0, 2).map((w) => w[0]).join('') : p.email[0]).toUpperCase();
  });

  /** Asks the server once whether a valid session already exists (for example after a page refresh). */
  restore(): Promise<boolean> {
    this.checking ??= firstValueFrom(this.http.get<CustomerProfile>(apiUrl('/me')))
      .then((p) => { this.state.set(p); return true; })
      .catch(() => { this.state.set(null); return false; });
    return this.checking;
  }

  /** Emails a six-digit code. Resolves even when the address has no account yet: one is made on first sign-in. */
  async requestCode(email: string): Promise<void> {
    // Fetching the CSRF cookie first means the request can carry its token.
    await firstValueFrom(this.http.get(apiUrl('/auth/csrf'), { responseType: 'text' }));
    await firstValueFrom(this.http.post(apiUrl('/auth/code'), { email }, { responseType: 'text' }));
  }

  async verify(email: string, code: string): Promise<CustomerProfile> {
    const profile = await firstValueFrom(this.http.post<CustomerProfile>(apiUrl('/auth/verify'), { email, code }));
    this.state.set(profile);
    this.checking = Promise.resolve(true);
    return profile;
  }

  async update(fullName: string, phone: string): Promise<void> {
    this.state.set(await firstValueFrom(this.http.put<CustomerProfile>(apiUrl('/me'), { fullName, phone })));
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(apiUrl('/auth/logout'), {}, { responseType: 'text' }));
    } finally {
      this.expire();
    }
  }

  /** Called when a customer request comes back 401: the session ended. */
  expire(): void {
    this.state.set(null);
    this.checking = Promise.resolve(false);
  }
}
