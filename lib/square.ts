import { SquareClient, SquareEnvironment } from 'square';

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

export const squareEnvironment = getSquareEnvironment();
export const isSandbox = squareEnvironment === 'sandbox';

export const squareClient = new SquareClient({
  token: process.env.SQUARE_ACCESS_TOKEN,
  environment: isSandbox ? SquareEnvironment.Sandbox : SquareEnvironment.Production,
});

export function getLocationId(): string {
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!locationId) {
    throw new Error('SQUARE_LOCATION_ID is not set');
  }
  return locationId;
}
