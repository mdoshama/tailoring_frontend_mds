import { describe, expect, it } from 'vitest';
import { safeAdminPath } from './admin.guard';

describe('safeAdminPath', () => {
  it('returns to an admin page, with its query', () => {
    expect(safeAdminPath('/admin/orders/abc')).toBe('/admin/orders/abc');
    expect(safeAdminPath('/admin/orders?status=PLACED')).toBe('/admin/orders?status=PLACED');
  });

  it('falls back to the staff home page for anything else', () => {
    expect(safeAdminPath(undefined)).toBe('/admin');
    expect(safeAdminPath('')).toBe('/admin');
    expect(safeAdminPath('/account')).toBe('/admin');
    expect(safeAdminPath('/administrator')).toBe('/admin');
    expect(safeAdminPath('https://evil.example/admin')).toBe('/admin');
    expect(safeAdminPath('//evil.example/admin')).toBe('/admin');
    expect(safeAdminPath('/admin/login?next=/admin')).toBe('/admin');
  });
});
