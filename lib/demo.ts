import { getSquareEnvironment } from './square-env';

// Demo mode is for the public portfolio deployment. Anyone can read the forecast and the
// catalog, signed-in users can add and edit items, and a nightly job resets the catalog.
// It only takes effect against the Square sandbox, so real sales are never made public.
export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
  if (env.DEMO_MODE?.trim().toLowerCase() !== 'true') {
    return false;
  }
  try {
    return getSquareEnvironment(env.SQUARE_ENVIRONMENT) === 'sandbox';
  } catch {
    return false;
  }
}

// Clerk user ids allowed to seed sales in demo mode. Seeded orders are completed Square
// orders, which can't be deleted, so the nightly reset can't undo them.
export function isAdmin(
  userId: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!userId) {
    return false;
  }
  const ids = (env.ADMIN_USER_IDS ?? '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean);
  return ids.includes(userId);
}

// Outside demo mode every signed-in user may seed, as before.
export function canSeed(userId: string | null | undefined): boolean {
  return isDemoMode() ? isAdmin(userId) : Boolean(userId);
}
