import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * The staff app: the order desk, the customers, the catalogue, prices and the team. It is a separate app from the
 * shop, with its own address and its own build, and shares the shop's code only where it shows the same thing
 * (a garment's picture, an invoice, the measurement lists). The pages themselves are in features/admin.
 */
@Component({
  selector: 'app-admin-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminApp {}
