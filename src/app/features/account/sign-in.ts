import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { ApiProblem } from '../../core/http/api';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sign in or create an account: an email address, then the six-digit code sent to it. */
@Component({
  selector: 'app-sign-in',
  imports: [RouterLink],
  template: `
    <section class="sheet">
      <p class="eyebrow">MDs Bespoke Tailor</p>
      @if (step() === 'email') {
        <h1>Sign in or create your account.</h1>
        <p class="lede">Enter your email and we'll send you a six-digit code. No password needed.</p>
        <form (submit)="sendCode($event)" novalidate>
          <label>Email
            <input #emailBox type="email" name="email" autocomplete="email" inputmode="email" maxlength="254" required
              [value]="email()" (input)="email.set(emailBox.value)" [attr.aria-invalid]="!!error()" aria-describedby="sign-in-msg" />
          </label>
          <p class="error" id="sign-in-msg" role="alert">{{ error() }}</p>
          <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Continue' }}</button>
        </form>
        <p class="fine">By continuing you agree to our <a routerLink="/terms">Terms of Sale</a> and <a routerLink="/privacy">Privacy Policy</a>.</p>
      } @else {
        <h1>Enter your code.</h1>
        <p class="lede">We sent a six-digit code to <b>{{ email() }}</b>. It expires in 10 minutes.</p>
        <form (submit)="verify($event)" novalidate>
          <label>Six-digit code
            <input #codeBox class="code" type="text" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required
              [value]="code()" (input)="onCode(codeBox.value)" [attr.aria-invalid]="!!error()" aria-describedby="sign-in-msg" />
          </label>
          <p class="error" id="sign-in-msg" role="alert">{{ error() }}</p>
          <button class="btn btn--primary" type="submit" [disabled]="busy() || code().length !== 6">{{ busy() ? 'Checking…' : 'Sign in' }}</button>
        </form>
        <div class="row">
          <button class="link" type="button" [disabled]="busy() || wait() > 0" (click)="resend()">
            {{ wait() > 0 ? 'Send a new code in ' + wait() + ' s' : 'Send a new code' }}
          </button>
          <button class="link" type="button" (click)="back()">Use a different email</button>
        </div>
        @if (resent()) { <p class="ok" role="status">A new code is on its way.</p> }
      }
    </section>
  `,
  styleUrl: './account.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignIn {
  /** Where to go after signing in (from ?next=). Only paths inside this site are followed. */
  readonly next = input<string>();

  private readonly auth = inject(CustomerAuthService);
  private readonly router = inject(Router);
  private readonly codeBox = viewChild<ElementRef<HTMLInputElement>>('codeBox');

  protected readonly step = signal<'email' | 'code'>('email');
  protected readonly email = signal('');
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly resent = signal(false);
  /** Seconds before another code can be asked for. */
  protected readonly wait = signal(0);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    // Already signed in: nothing to do here.
    void this.auth.restore().then((yes) => { if (yes) { void this.router.navigateByUrl(this.target()); } });
    effect(() => this.codeBox()?.nativeElement.focus());
  }

  protected async sendCode(event: Event): Promise<void> {
    event.preventDefault();
    const email = this.email().trim();
    if (!EMAIL.test(email)) {
      this.error.set('Enter a valid email address.');
      return;
    }
    this.email.set(email);
    if (await this.request()) {
      this.code.set('');
      this.step.set('code');
    }
  }

  protected async resend(): Promise<void> {
    this.resent.set(false);
    if (await this.request()) {
      this.resent.set(true);
    }
  }

  protected onCode(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    this.code.set(digits);
    const box = this.codeBox()?.nativeElement;
    if (box && box.value !== digits) {
      box.value = digits;
    }
    this.error.set('');
  }

  protected async verify(event: Event): Promise<void> {
    event.preventDefault();
    if (this.code().length !== 6 || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.verify(this.email(), this.code());
      await this.router.navigateByUrl(this.target());
    } catch (e) {
      this.error.set(message(e, 'That code is not correct or has expired.'));
      this.code.set('');
    } finally {
      this.busy.set(false);
    }
  }

  protected back(): void {
    this.step.set('email');
    this.error.set('');
    this.resent.set(false);
  }

  private async request(): Promise<boolean> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.requestCode(this.email());
      this.startWait();
      return true;
    } catch (e) {
      this.error.set(message(e, 'We could not send the code. Please try again.'));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private startWait(): void {
    clearInterval(this.timer);
    this.wait.set(30);
    this.timer = setInterval(() => {
      this.wait.update((s) => Math.max(0, s - 1));
      if (this.wait() === 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }

  /** Never follow a link to another site after sign-in. */
  private target(): string {
    const next = this.next();
    return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/sign-in') ? next : '/account';
  }
}

function message(e: unknown, fallback: string): string {
  const p = e as Partial<ApiProblem> | null;
  if (p?.status === 0) {
    return 'Could not reach the server. Please check your connection.';
  }
  return (p?.status === 401 || p?.status === 429 || p?.status === 503) && p.detail ? p.detail : fallback;
}
