import { isAdmin, isDemoMode } from '../demo';

describe('isDemoMode', () => {
  it('is off unless DEMO_MODE is true', () => {
    expect(isDemoMode({})).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'false' })).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'TRUE' })).toBe(true);
  });

  it('never turns on against production Square', () => {
    expect(isDemoMode({ DEMO_MODE: 'true', SQUARE_ENVIRONMENT: 'production' })).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'true', SQUARE_ENVIRONMENT: 'bogus' })).toBe(false);
    expect(isDemoMode({ DEMO_MODE: 'true', SQUARE_ENVIRONMENT: 'sandbox' })).toBe(true);
  });
});

describe('isAdmin', () => {
  const env = { ADMIN_USER_IDS: 'user_a, user_b' };

  it('matches listed Clerk user ids', () => {
    expect(isAdmin('user_b', env)).toBe(true);
    expect(isAdmin('user_c', env)).toBe(false);
  });

  it('is false when signed out or when no admins are set', () => {
    expect(isAdmin(null, env)).toBe(false);
    expect(isAdmin('user_a', {})).toBe(false);
  });
});
