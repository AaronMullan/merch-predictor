import { SquareClient, SquareEnvironment } from 'square';
import { getSquareEnvironment } from './square-env';

export { getSquareEnvironment, type SquareEnvironmentName } from './square-env';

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
