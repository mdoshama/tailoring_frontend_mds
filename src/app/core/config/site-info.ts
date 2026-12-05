/**
 * Single source of truth for business details shown across the site
 * (footer, contact page, legal pages). The business trades from the United States, in US dollars.
 *
 * Anything left empty here is simply not shown: fill in the street address, phone and
 * registration details when they are ready, and they appear everywhere at once.
 */
export interface SocialLink {
  label: string;
  url: string;
}

export interface SiteInfo {
  brandName: string;
  website: string;
  legalName: string;
  /** Company registration, e.g. a state entity number. Hidden while empty. */
  registrationNumber: string;
  address: { street: string; city: string; state: string; postalCode: string; country: string };
  /** As customers should read it, e.g. "+1 (760) 555-0100". Hidden while empty. */
  phone: string;
  email: string;
  openingHours: string;
  social: readonly SocialLink[];
  /** Who answers complaints and privacy requests. */
  customerCare: { name: string; email: string };
  policy: { lastUpdated: string; fitGuaranteeDays: string; productionTime: string };
}

export const SITE_INFO: SiteInfo = {
  brandName: 'MDs Bespoke Tailor',
  website: 'https://www.mdsbespoketailor.com',
  legalName: 'MDs Bespoke Tailor',
  registrationNumber: '',

  address: {
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
  },

  phone: '',
  email: 'contact@mdsbespoketailor.com',
  openingHours: 'Fittings are by appointment.',

  /** Official MDs Bespoke Tailor social accounts. */
  social: [
    { label: 'Instagram', url: 'https://www.instagram.com/mdsbespoketailor' },
    { label: 'Facebook', url: 'https://www.facebook.com/mdsbespoketailor' },
    { label: 'TikTok', url: 'https://www.tiktok.com/@mdsbespoketailor' },
    { label: 'YouTube', url: 'https://www.youtube.com/@mdsbespoketailor' },
  ],

  customerCare: {
    name: 'MDs Customer Care',
    email: 'contact@mdsbespoketailor.com',
  },

  policy: {
    lastUpdated: '2 December 2026',
    /** Days after delivery within which a fit adjustment can be requested. */
    fitGuaranteeDays: '30',
    /** Typical production time shown in the FAQ. */
    productionTime: '4–6 weeks',
  },
};

/** The address on one line, with whatever parts are filled in: "Street, City, ST 00000, United States". */
export function fullAddress(): string {
  const a = SITE_INFO.address;
  const region = [a.state, a.postalCode].filter(Boolean).join(' ');
  return [a.street, a.city, region, a.country].filter(Boolean).join(', ');
}

/** Lines of the postal address for an address block; just the country until the rest is filled in. */
export function addressLines(): string[] {
  const a = SITE_INFO.address;
  const cityLine = [a.city, [a.state, a.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [a.street, cityLine, a.country].filter(Boolean);
}
