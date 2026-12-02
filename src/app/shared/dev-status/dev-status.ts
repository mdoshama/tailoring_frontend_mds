import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap, timer } from 'rxjs';
import { StatusService } from '../../core/api/status.service';

type State = 'checking' | 'up' | 'down';

/**
 * Development-only badge showing whether the backend API is reachable.
 * Rendered only when environment.production is false.
 */
@Component({
  selector: 'app-dev-status',
  templateUrl: './dev-status.html',
  styleUrl: './dev-status.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DevStatus {
  private readonly statusService = inject(StatusService);
  protected readonly state = signal<State>('checking');

  constructor() {
    // Re-check every 10 s so starting/stopping the backend shows up without a reload.
    timer(0, 10_000)
      .pipe(
        switchMap(() =>
          this.statusService.getStatus().pipe(
            map((res): State => (res.status === 'ok' ? 'up' : 'down')),
            catchError(() => of<State>('down')),
          ),
        ),
        startWith<State>('checking'),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }
}
