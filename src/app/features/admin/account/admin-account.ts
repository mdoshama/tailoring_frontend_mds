import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiProblem } from '../../../core/http/api';
import { AdminAuthService, STAFF_ROLE_LABEL } from '../admin-auth.service';

/** The signed-in staff member's own account: who they are, their role, and changing their password. */
@Component({
  selector: 'app-admin-account',
  template: `
    <header class="pg__head">
      <div>
        <h1>My account</h1>
        <p>{{ auth.profile()?.displayName }} · {{ auth.profile()?.email }} · <span class="pill" [attr.data-role]="auth.profile()?.role">{{ role() }}</span></p>
      </div>
    </header>

    <form class="card form" (submit)="save($event, cur.value, nw.value, again.value)" novalidate>
      <h2 class="card__title">Change my password</h2>
      <label class="field">Current password
        <input #cur type="password" name="current-password" autocomplete="current-password" maxlength="128" />
      </label>
      <label class="field">New password (at least 12 characters)
        <input #nw type="password" name="new-password" autocomplete="new-password" maxlength="128" />
      </label>
      <label class="field">New password again
        <input #again type="password" name="new-password-again" autocomplete="new-password" maxlength="128" />
      </label>
      @if (error()) { <p class="msg msg--error" role="alert">{{ error() }}</p> }
      @if (done()) { <p class="msg msg--ok" role="status">Your password is changed. Use it the next time you sign in.</p> }
      <button type="submit" class="btn" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Change password' }}</button>
    </form>
    <p class="soft note">To change your name, email or role, ask an admin.</p>
  `,
  styles: `
    .form { display: grid; gap: 14px; max-width: 460px; .btn { justify-self: start; } }
    .note { margin: 16px 0 0; font-size: 13px; }
  `,
  styleUrl: '../admin-ui.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccount {
  protected readonly auth = inject(AdminAuthService);
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal('');

  protected role(): string {
    const role = this.auth.profile()?.role;
    return role ? STAFF_ROLE_LABEL[role] : '';
  }

  protected async save(event: Event, current: string, next: string, again: string): Promise<void> {
    event.preventDefault();
    this.done.set(false);
    if (!current || next.length < 12) {
      this.error.set('Enter your current password and a new one of at least 12 characters.');
      return;
    }
    if (next !== again) {
      this.error.set('The two new passwords are not the same.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.changePassword(current, next);
      this.done.set(true);
      (event.target as HTMLFormElement).reset();
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.error.set(p?.errors ? Object.values(p.errors)[0] : (p?.detail ?? 'Your password could not be changed. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }
}
