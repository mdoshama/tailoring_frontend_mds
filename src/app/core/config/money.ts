/** The one currency the shop trades in. Every price on the site and in the admin portal is in US dollars. */
export const CURRENCY = 'USD';

/** "$1,200" or "$1,200.50": no cents when the price is a whole number of dollars. */
export function usd(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
