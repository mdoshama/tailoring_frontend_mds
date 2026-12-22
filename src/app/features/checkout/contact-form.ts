import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CashContact, OrderContact } from '../../core/api/order.service';

/** Delivery details as they are typed: every field is text until it is sent. */
export type ContactDraft = { [K in keyof CashContact]: string };

export const EMPTY_CONTACT: ContactDraft = { name: '', phone: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: 'US' };

/** A draft started from details already known (an order, or the account), keeping anything not known empty. */
export function contactDraft(from: Partial<OrderContact> | null | undefined, fallback: ContactDraft = EMPTY_CONTACT): ContactDraft {
  return {
    name: from?.name || fallback.name, phone: from?.phone || fallback.phone, line1: from?.line1 || fallback.line1,
    line2: from?.line1 ? from.line2 ?? '' : fallback.line2, city: from?.city || fallback.city, region: from?.region || fallback.region,
    postalCode: from?.postalCode || fallback.postalCode, country: from?.country || fallback.country,
  };
}

/** The first thing still missing or wrong, in words for the customer; null when the details can be sent. The server checks the same. */
export function contactProblem(c: ContactDraft): string | null {
  if (c.name.trim().length < 2) {
    return 'Add your full name.';
  }
  if (!/^[+0-9 ()-]{6,32}$/.test(c.phone.trim())) {
    return 'Add a phone number your tailor can reach you on (digits, spaces and + ( ) - only).';
  }
  if (!c.line1.trim() || !c.city.trim() || !c.region.trim()) {
    return 'Add your delivery address: street, city and state.';
  }
  if (!/^[A-Za-z0-9 -]{3,16}$/.test(c.postalCode.trim())) {
    return 'Add your ZIP or postal code.';
  }
  return null;
}

/** The draft as the server takes it. */
export function toContact(c: ContactDraft): CashContact {
  return {
    name: c.name.trim(), phone: c.phone.trim(), line1: c.line1.trim(), line2: c.line2.trim() || null,
    city: c.city.trim(), region: c.region.trim(), postalCode: c.postalCode.trim(), country: c.country,
  };
}

/** Name, phone and delivery address. Used at checkout, and to change the delivery details of a placed order. */
@Component({
  selector: 'app-contact-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cf">
      <label class="cf__wide">Full name
        <input #n type="text" name="name" autocomplete="name" maxlength="120" [value]="value().name" (input)="set('name', n.value)" />
      </label>
      <label class="cf__wide">Phone
        <input #p type="tel" name="phone" autocomplete="tel" inputmode="tel" maxlength="32" [value]="value().phone" (input)="set('phone', p.value)" />
      </label>
      <label class="cf__wide">Delivery address
        <input #l1 type="text" name="address-line1" autocomplete="address-line1" maxlength="120" placeholder="Street address" [value]="value().line1" (input)="set('line1', l1.value)" />
      </label>
      <label class="cf__wide"><span class="cf__sr">Apartment, suite or unit</span>
        <input #l2 type="text" name="address-line2" autocomplete="address-line2" maxlength="120" placeholder="Apartment, suite or unit (optional)" [value]="value().line2" (input)="set('line2', l2.value)" />
      </label>
      <label>City
        <input #c type="text" name="city" autocomplete="address-level2" maxlength="80" [value]="value().city" (input)="set('city', c.value)" />
      </label>
      <label>State
        <input #r type="text" name="state" autocomplete="address-level1" maxlength="80" [value]="value().region" (input)="set('region', r.value)" />
      </label>
      <label>ZIP code
        <input #z type="text" name="postal-code" autocomplete="postal-code" maxlength="16" [value]="value().postalCode" (input)="set('postalCode', z.value)" />
      </label>
      <label>Country
        <select #co name="country" autocomplete="country" (change)="set('country', co.value)">
          <option value="US" [selected]="value().country === 'US'">United States</option>
          <option value="CA" [selected]="value().country === 'CA'">Canada</option>
          <option value="GB" [selected]="value().country === 'GB'">United Kingdom</option>
        </select>
      </label>
    </div>
  `,
  styles: `
    :host { display: block; }
    .cf { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .cf__wide { grid-column: 1 / -1; }
    .cf__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    label { display: grid; gap: 6px; font-size: 13px; color: var(--color-text-muted); }
    input, select {
      width: 100%; min-height: 52px; padding: 0 14px; border: 1px solid #d2d2d7; border-radius: 12px; background: #fff; color: var(--color-text);
      font: inherit; font-size: 16px;
    }
    input:focus, select:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 4px rgba(0, 113, 227, 0.16); }
    @media (max-width: 520px) { .cf { grid-template-columns: 1fr; } }
  `,
})
export class ContactForm {
  readonly value = input.required<ContactDraft>();
  readonly changed = output<ContactDraft>();

  protected set(key: keyof ContactDraft, text: string): void {
    this.changed.emit({ ...this.value(), [key]: text });
  }
}
