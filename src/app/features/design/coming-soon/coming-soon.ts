import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

const NAMES: Record<string, string> = {};

/** Shown for garments whose online designer is not built yet. */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink],
  template: `
    <section class="soon">
      <h1>The {{ name() }} designer is on its way.</h1>
      <p>Until then, design a suit, a jacket or a shirt online, or book a fitting and we will make your {{ name() }} in person.</p>
      <p class="soon__actions">
        <a class="btn btn--primary" routerLink="/design/suit">Design a suit</a>
        <a class="btn btn--secondary" routerLink="/design/jacket">Design a jacket</a>
        <a class="btn btn--secondary" routerLink="/design/shirt">Design a shirt</a>
        <a class="btn btn--secondary" routerLink="/contact">Book a fitting</a>
      </p>
    </section>
  `,
  styles: '.soon{max-width:640px;margin:0 auto;padding:96px 22px;text-align:center}h1{font-size:clamp(32px,6vw,48px);line-height:1.1;margin:0 0 16px}p{font-size:19px;color:var(--color-text-muted)}.soon__actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:28px}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoon {
  private readonly garment = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('garment') ?? '')), { initialValue: '' });
  protected readonly name = computed(() => NAMES[this.garment()] ?? 'garment');
}
