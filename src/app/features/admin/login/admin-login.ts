import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiProblem } from '../../../core/http/api';
import { AdminAuthService } from '../admin-auth.service';
import { safeAdminPath } from '../admin.guard';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLogin {
  /** ?next=: the admin page to open after signing in. */
  readonly next = input<string>();
  /** ?expired=1: the person was signed out while working. */
  readonly expired = input<string>();

  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async submit(event: Event, email: string, password: string): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    this.error.set('');
    if (!email.trim() || !password) {
      this.error.set('Enter your email and password.');
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.login(email.trim(), password);
      await this.router.navigateByUrl(safeAdminPath(this.next()));
    } catch (e) {
      const problem = e as ApiProblem;
      this.error.set(
        problem.status === 429
          ? (problem.detail ?? 'Too many attempts. Please wait and try again.')
          : problem.status === 401
            ? 'The email or password is not correct.'
            : 'Could not sign in right now. Please try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
