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
        <p>{{ auth.profile()?.displayName }} · {{ auth.profile()?.email }} · <span class="badge rounded-pill pill" [attr.data-role]="auth.profile()?.role">{{ role() }}</span></p>
      </div>
    </header>

    <form class="card card-body form" (submit)="save($event, cur.value, nw.value, again.value)" novalidate>
      <h2 class="card-title">Change my password</h2>
      <label class="field">Current password
        <input class="form-control" #cur type="password" name="current-password" autocomplete="current-password" maxlength="128" />
      </label>
      <label class="field">New password (at least 12 characters)
        <input class="form-control" #nw type="password" name="new-password" autocomplete="new-password" maxlength="128" />
      </label>
      <label class="field">New password again
        <input class="form-control" #again type="password" name="new-password-again" autocomplete="new-password" maxlength="128" />
      </label>
      @if (error()) { <p class="msg text-danger" role="alert">{{ error() }}</p> }
      @if (done()) { <p class="msg text-success" role="status">Your password is changed. You stay signed in here; every other device has been signed out.</p> }
      <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Change password' }}</button>
    </form>
    <section class="card card-body form">
      <h2 class="card-title">Where I am signed in</h2>
      <p class="text-body-secondary sm">You stay signed in on a device for a week, or until you have been away from it for a day. If you used a shared or borrowed computer and did not sign out, sign it out from here.</p>
      @if (othersDone()) { <p class="msg text-success" role="status">Every other device is signed out. You are still signed in here.</p> }
      @if (othersError()) { <p class="msg text-danger" role="alert">{{ othersError() }}</p> }
      <button type="button" class="btn btn-light border" [disabled]="busy()" (click)="signOutOthers()">Sign out of my other devices</button>
    </section>
    <p class="text-body-secondary note">To change your name, email or role, ask an admin.</p>
  `,
  styles: `
    .form { display: grid; gap: 14px; max-width: 460px; .btn { justify-self: start; } }
    .note { margin: 16px 0 0; font-size: 13px; }
    section.form { margin-top: 20px; }
    .sm { margin: 0; font-size: 13px; line-height: 1.45; }
  `,
  styleUrl: '../admin-ui.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccount {
  protected readonly auth = inject(AdminAuthService);
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal('');
  protected readonly othersDone = signal(false);
  protected readonly othersError = signal('');

  protected role(): string {
    const role = this.auth.profile()?.role;
    return role ? STAFF_ROLE_LABEL[role] : '';
  }

  protected async signOutOthers(): Promise<void> {
    this.busy.set(true);
    this.othersDone.set(false);
    this.othersError.set('');
    try {
      await this.auth.logoutOthers();
      this.othersDone.set(true);
    } catch {
      this.othersError.set('That did not work just now. Please try again.');
    } finally {
      this.busy.set(false);
    }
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
