/**
 * Single source of truth for business details shown across the site
 * (footer, contact page, legal pages).
 *
 * Nepal's E-Commerce Act 2025 requires the business name, address, contact details,
 * registration number, PAN/VAT and a grievance contact to be shown, and changes to be
 * published within 48 hours. Update this file and redeploy.
 *
 * Registration number and PAN/VAT are still empty and MUST be filled in before launch.
 */
export interface SocialLink {
  label: string;
  url: string;
}

export const SITE_INFO = {
  brandName: 'MDs Bespoke Tailor',
  website: 'https://www.mdsbespoketailor.com',
  legalName: 'MDs Bespoke Tailor',
  /** Fill in before launch (E-Commerce Act). Hidden on the site while empty. */
  registrationNumber: '',
  /** Fill in before launch (E-Commerce Act). Hidden on the site while empty. */
  panVat: '',

  address: {
    street: 'Chhaya Complex, Showroom No. 102',
    area: 'Thamel',
    city: 'Kathmandu',
    postalCode: '44600',
    country: 'Nepal',
  },

  phone: '+977 985-1091293',
  /** Digits only, with country code, for wa.me links, e.g. 9779800000000. */
  whatsappNumber: '9779851091293',
  email: 'contact@mdsbespoketailor.com',
  openingHours: 'Call or WhatsApp to arrange your visit.',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Chhaya%20Complex%2C%20Thamel%2C%20Kathmandu',

  /** Official MDs Bespoke Tailor social accounts. */
  social: [
    { label: 'Instagram', url: 'https://www.instagram.com/mdsbespoketailor' },
    { label: 'Facebook', url: 'https://www.facebook.com/mdsbespoketailor' },
    { label: 'TikTok', url: 'https://www.tiktok.com/@mdsbespoketailor' },
    { label: 'YouTube', url: 'https://www.youtube.com/@mdsbespoketailor' },
  ] satisfies SocialLink[],

  /** Person who handles complaints and privacy requests (E-Commerce Act / Privacy Act). */
  grievanceOfficer: {
    name: 'MDs Customer Care',
    email: 'contact@mdsbespoketailor.com',
  },

  policy: {
    lastUpdated: '19 November 2026',
    /** Days after delivery within which a fit adjustment can be requested. */
    fitGuaranteeDays: '30',
    /** Typical production time shown in the FAQ. */
    productionTime: '4–6 weeks',
  },
} as const;

export function fullAddress(): string {
  const a = SITE_INFO.address;
  return [a.street, a.area, `${a.city} ${a.postalCode}`, a.country].join(', ');
}
