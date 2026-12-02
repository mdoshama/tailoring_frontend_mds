import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_INFO, fullAddress } from '../../core/config/site-info';

@Component({
  selector: 'app-contact',
  imports: [RouterLink],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contact {
  protected readonly site = SITE_INFO;
  protected readonly address = fullAddress();
  protected readonly whatsappUrl = `https://wa.me/${SITE_INFO.whatsappNumber}`;
  protected readonly mailUrl = `mailto:${SITE_INFO.email}`;
  /** Split so long addresses wrap at the @ on narrow screens. */
  protected readonly emailParts = SITE_INFO.email.split('@');
  protected readonly telUrl = `tel:${SITE_INFO.phone.replace(/\s+/g, '')}`;
}
