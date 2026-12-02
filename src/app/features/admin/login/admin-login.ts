import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiProblem } from '../../../core/http/api';
import { AdminAuthService } from '../admin-auth.service';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLogin {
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
      await this.router.navigate(['/admin']);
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
