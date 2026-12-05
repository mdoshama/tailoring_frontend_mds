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
  protected readonly telUrl = `tel:${SITE_INFO.phone.replace(/[^\d+]/g, '')}`;
  protected readonly year = new Date().getFullYear();

  /** Only pages that exist today. */
  protected readonly columns: readonly FooterColumn[] = [
    {
      title: 'Design',
      links: [
        { label: 'Design a suit', path: '/design/suit' },
        { label: 'Design a three-piece', path: '/design/three-piece' },
        { label: 'Design a jacket', path: '/design/jacket' },
        { label: 'Design a shirt', path: '/design/shirt' },
        { label: 'Design trousers', path: '/design/trouser' },
        { label: 'Design a waistcoat', path: '/design/waistcoat' },
        { label: 'Book a fitting', path: '/contact' },
      ],
    },
    {
      title: 'Help',
      links: [
        { label: 'FAQ', path: '/faq' },
        { label: 'Fit guarantee', path: '/faq', fragment: 'fit-guarantee' },
        { label: 'Contact us', path: '/contact' },
      ],
    },
  ];
}
