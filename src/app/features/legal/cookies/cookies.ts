import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_INFO, fullAddress } from '../../../core/config/site-info';

@Component({
  selector: 'app-cookies',
  imports: [RouterLink],
  templateUrl: './cookies.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cookies {
  protected readonly site = SITE_INFO;
  protected readonly address = fullAddress();
}
