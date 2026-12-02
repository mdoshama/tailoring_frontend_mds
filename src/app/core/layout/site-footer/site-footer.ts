import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_INFO, fullAddress } from '../../config/site-info';

interface FooterLink {
  label: string;
  path: string;
  fragment?: string;
}

interface FooterColumn {
  title: string;
  links: readonly FooterLink[];
}

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly site = SITE_INFO;
  protected readonly address = fullAddress();
  protected readonly year = new Date().getFullYear();

  /** Only pages that exist today. Shirt, trouser and account pages return as they are built. */
  protected readonly columns: readonly FooterColumn[] = [
    {
      title: 'Design',
      links: [
        { label: 'Design a jacket', path: '/design/jacket' },
        { label: 'Book a fitting', path: '/contact' },
      ],
    },
    {
      title: 'Help',
      links: [
        { label: 'FAQ', path: '/faq' },
        { label: 'Fit guarantee', path: '/faq', fragment: 'fit-guarantee' },
        { label: 'Terms of Sale', path: '/terms' },
        { label: 'Contact us', path: '/contact' },
      ],
    },
  ];
}
