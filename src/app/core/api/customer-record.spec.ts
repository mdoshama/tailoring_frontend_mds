import { describe, expect, it } from 'vitest';
import { figuresOf, initials } from './customer-record';

const order = (status: string, total: number, placedAt: string) => ({ status, total, placedAt }) as Parameters<typeof figuresOf>[0][number];

describe('a customer’s figures', () => {
  it('counts placed orders only: not the bag, and not cancelled ones', () => {
    const f = figuresOf([
      order('PENDING_PAYMENT', 900, '2026-12-20T10:00:00Z'), order('SUBMITTED', 1210.25, '2026-12-10T10:00:00Z'),
      order('DELIVERED', 450.1, '2026-11-01T10:00:00Z'), order('CANCELLED', 300, '2026-10-01T10:00:00Z'),
    ]);
    expect(f).toEqual({ orders: 2, openOrders: 1, orderedValue: 1660.35, firstOrderAt: '2026-11-01T10:00:00Z', lastOrderAt: '2026-12-10T10:00:00Z', bagWaiting: true });
  });

  it('is all zero for a new customer', () => {
    expect(figuresOf([])).toEqual({ orders: 0, openOrders: 0, orderedValue: 0, firstOrderAt: null, lastOrderAt: null, bagWaiting: false });
  });
});

describe('initials', () => {
  it('takes the first and last name, or the email when there is no name', () => {
    expect(initials('Asha Kumari Rai', 'a@example.com')).toBe('AR');
    expect(initials('Asha', 'a@example.com')).toBe('A');
    expect(initials(' ', 'zed@example.com')).toBe('Z');
  });
});
