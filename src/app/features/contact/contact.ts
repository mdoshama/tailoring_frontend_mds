import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SITE_INFO, addressLines, fullAddress } from '../../core/config/site-info';

@Component({
  selector: 'app-contact',
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contact {
  protected readonly site = SITE_INFO;
  protected readonly address = fullAddress();
  protected readonly addressLines = addressLines();
  protected readonly mailUrl = `mailto:${SITE_INFO.email}`;
  protected readonly fittingUrl = `mailto:${SITE_INFO.email}?subject=${encodeURIComponent('Book a fitting')}`;
  /** Split so long addresses wrap at the @ on narrow screens. */
  protected readonly emailParts = SITE_INFO.email.split('@');
  protected readonly telUrl = `tel:${SITE_INFO.phone.replace(/[^\d+]/g, '')}`;
}
