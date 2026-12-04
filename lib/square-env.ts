// Kept apart from lib/square.ts so middleware can read it without loading the Square SDK.

export type SquareEnvironmentName = 'sandbox' | 'production';

// SQUARE_ENVIRONMENT picks the Square account to talk to. It defaults to sandbox so a
// missing setting can never point the app at real sales.
export function getSquareEnvironment(
  value = process.env.SQUARE_ENVIRONMENT
): SquareEnvironmentName {
  const name = (value ?? 'sandbox').trim().toLowerCase();
  if (name === 'sandbox' || name === 'production') {
    return name;
  }
  throw new Error(`SQUARE_ENVIRONMENT must be "sandbox" or "production", got "${value}"`);
}
