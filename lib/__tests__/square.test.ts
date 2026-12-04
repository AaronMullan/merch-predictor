import { getSquareEnvironment } from '../square';

describe('getSquareEnvironment', () => {
  it('defaults to sandbox', () => {
    expect(getSquareEnvironment(undefined)).toBe('sandbox');
  });

  it('accepts sandbox and production in any case', () => {
    expect(getSquareEnvironment('Production')).toBe('production');
    expect(getSquareEnvironment(' sandbox ')).toBe('sandbox');
  });

  it('rejects anything else', () => {
    expect(() => getSquareEnvironment('prod')).toThrow('SQUARE_ENVIRONMENT');
  });
});
