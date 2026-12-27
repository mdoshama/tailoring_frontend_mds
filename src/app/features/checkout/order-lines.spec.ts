import { describe, expect, it } from 'vitest';
import { Order, OrderItem } from '../../core/api/order.service';
import { contactDraft, contactProblem, EMPTY_CONTACT, toContact } from './contact-form';
import { designSections, glance, totalLines } from './order-lines';

const payment = (over: Partial<Order['payment']>): Order['payment'] => ({
  status: 'UNPAID', method: null, subtotal: 1830, tax: 141.83, shipping: 25, discount: 0, total: 1996.83, paidAt: null, taxRatePercent: 7.75,
  stripePaymentIntent: null, refundable: false, cashReceivable: false, ...over,
});

describe('order totals', () => {
  it('lists garments, tax with its rate, delivery and the total', () => {
    expect(totalLines({ status: 'PENDING_PAYMENT', payment: payment({}) })).toEqual([
      { label: 'Subtotal', value: '$1,830' }, { label: 'Sales tax (7.75%)', value: '$141.83' }, { label: 'Delivery', value: '$25' },
      { label: 'Total', value: '$1,996.83', total: true },
    ]);
  });

  it('leaves tax out when none is charged and says delivery is free', () => {
    const lines = totalLines({ status: 'SUBMITTED', payment: payment({ tax: 0, shipping: 0, total: 1830, method: 'CASH' }) });
    expect(lines.map((l) => l.label)).toEqual(['Subtotal', 'Delivery', 'To pay in cash on delivery']);
    expect(lines[1].value).toBe('Free');
  });

  it('says how a settled order was paid', () => {
    expect(totalLines({ status: 'DELIVERED', payment: payment({ status: 'PAID', method: 'CASH' }) }).at(-1)?.label).toBe('Paid in cash');
    expect(totalLines({ status: 'CANCELLED', payment: payment({ status: 'REFUNDED', method: 'CARD', taxRatePercent: null }) }).map((l) => l.label))
      .toEqual(['Subtotal', 'Sales tax', 'Delivery', 'Refunded']);
  });
});

describe('a garment at a glance', () => {
  it('names the cloth, construction and how it is measured', () => {
    const item = {
      options: [{ key: 'lapel', name: 'Lapel', value: 'notch', label: 'Notch' }, { key: 'fabric', name: 'Cloth', value: 'x', label: '4521, Test Mill' },
        { key: 'construction', name: 'Construction', value: 'HALF_CANVAS', label: 'Half canvas' }],
      measurementMode: 'OWN', measurements: [{ code: 'chest', name: 'Chest', valueCm: 100 }],
    } as unknown as OrderItem;
    expect(glance(item)).toEqual([{ name: 'Cloth', value: '4521, Test Mill' }, { name: 'Construction', value: 'Half canvas' }, { name: 'Measurements', value: 'Your own (1)' }]);
  });
});

describe('the full design, in groups', () => {
  const opt = (key: string, name: string, label: string) => ({ key, name, value: key, label, referenceId: null });

  it('groups choices by the studio step they were made in, and leaves out what the glance already shows', () => {
    const sections = designSections({ options: [
      opt('fabric', 'Cloth', '170, Loro Piana'), opt('clothCut', 'Cloth to cut', '3.5 m'), opt('construction', 'Construction', 'Fused'),
      opt('piping', 'Piping', 'Match the lining'), opt('monogram', 'Monogram', 'NS'),
      opt('lapel', 'Lapels: Shape', 'Notch'), opt('lapelWidth', 'Lapels: Width', 'Standard'), opt('trouserHem', 'Trousers: Hem', 'Turn-ups, 5 cm'),
      opt('height', 'Height', '180.3 cm'),
    ] });
    expect(sections).toEqual([
      { title: 'Lapels', rows: [{ name: 'Shape', value: 'Notch' }, { name: 'Width', value: 'Standard' }] },
      { title: 'Trousers', rows: [{ name: 'Hem', value: 'Turn-ups, 5 cm' }] },
      { title: 'Finishing', rows: [{ name: 'Piping', value: 'Match the lining' }, { name: 'Monogram', value: 'NS' }] },
      { title: 'More', rows: [{ name: 'Cloth to cut', value: '3.5 m' }, { name: 'Height', value: '180.3 cm' }] },
    ]);
  });

  it('is empty for a garment with nothing beyond the glance', () => {
    expect(designSections({ options: [opt('fabric', 'Cloth', 'x')] })).toEqual([]);
  });
});

describe('delivery details', () => {
  const good = { name: 'Asha Rai', phone: '+1 760 555 0100', line1: '1 Main St', line2: ' ', city: 'Oceanside', region: 'CA', postalCode: '92054', country: 'US' };

  it('asks for what is missing, one thing at a time', () => {
    expect(contactProblem(EMPTY_CONTACT)).toBe('Add your full name.');
    expect(contactProblem({ ...good, phone: 'call me' })).toContain('phone');
    expect(contactProblem({ ...good, city: '' })).toContain('address');
    expect(contactProblem({ ...good, postalCode: '9' })).toContain('ZIP');
    expect(contactProblem(good)).toBeNull();
  });

  it('sends tidy details, with an empty second line as none', () => {
    expect(toContact({ ...good, name: ' Asha Rai ' })).toEqual({ ...good, name: 'Asha Rai', line2: null });
  });

  it('starts from a past order, or from the account when there is none', () => {
    const account = { ...EMPTY_CONTACT, name: 'Asha', phone: '555 0100' };
    expect(contactDraft(null, account)).toEqual(account);
    expect(contactDraft({ name: 'Asha Rai', phone: null, line1: '1 Main St', line2: null, city: 'Oceanside', region: 'CA', postalCode: '92054', country: 'US' }, account))
      .toEqual({ name: 'Asha Rai', phone: '555 0100', line1: '1 Main St', line2: '', city: 'Oceanside', region: 'CA', postalCode: '92054', country: 'US' });
  });
});
