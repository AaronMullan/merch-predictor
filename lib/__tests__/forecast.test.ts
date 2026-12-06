import { resolveTour } from '@/data/tour';
import {
  assignOrdersToShows,
  buildForecast,
  calculateAverageSalesPerCapacity,
  calculateRemainingStock,
  localDate,
  type SaleOrder,
  type ShowWithSales,
} from '../forecast';

describe('calculateAverageSalesPerCapacity', () => {
  it('averages units per head of capacity across shows', () => {
    const shows: ShowWithSales[] = [
      { city: 'A', date: '2024-01-01', capacity: 1000, sales: { shirt: 50, poster: 100 } },
      { city: 'B', date: '2024-01-02', capacity: 2000, sales: { shirt: 100, poster: 200 } },
    ];
    const averages = calculateAverageSalesPerCapacity(shows);
    expect(averages.shirt).toBeCloseTo(0.05);
    expect(averages.poster).toBeCloseTo(0.1);
  });

  it('ignores shows without sales', () => {
    const shows: ShowWithSales[] = [
      { city: 'A', date: '2024-01-01', capacity: 1000, sales: { shirt: 50 } },
      { city: 'B', date: '2024-01-02', capacity: 2000 },
    ];
    expect(calculateAverageSalesPerCapacity(shows)).toEqual({ shirt: 0.05 });
  });

  it('counts a show where an item sold zero, so its average is not inflated', () => {
    const shows: ShowWithSales[] = [
      { city: 'A', date: '2024-01-01', capacity: 1000, sales: { shirt: 50, poster: 20 } },
      { city: 'B', date: '2024-01-02', capacity: 1000, sales: { shirt: 50 } },
    ];
    const averages = calculateAverageSalesPerCapacity(shows);
    // 20 posters over 2000 heads, not 20 over 1000.
    expect(averages.poster).toBeCloseTo(0.01);
    expect(averages.shirt).toBeCloseTo(0.05);
  });

  it('returns an empty object when there are no sales', () => {
    expect(calculateAverageSalesPerCapacity([])).toEqual({});
  });
});

describe('calculateRemainingStock', () => {
  const shows = [
    { city: 'Past', date: '2025-01-01', capacity: 1000 },
    { city: 'Later', date: '2025-03-01', capacity: 500 },
    { city: 'Sooner', date: '2025-02-01', capacity: 1000 },
  ];

  it('subtracts predicted sales show by show, in date order, from today on', () => {
    const { stockByShow, finalStock } = calculateRemainingStock(
      'shirt',
      shows,
      '2025-01-15',
      { shirt: 0.1 },
      120
    );
    expect(stockByShow).toEqual({ '2025-02-01': 120, '2025-03-01': 20 });
    expect(finalStock).toBe(-30);
  });

  it('predicts nothing for an item with no sales history', () => {
    const { finalStock } = calculateRemainingStock('new', shows, '2025-01-15', {}, 10);
    expect(finalStock).toBe(10);
  });
});

describe('localDate', () => {
  it('returns the calendar date in the given time zone', () => {
    expect(localDate('2026-10-18T03:00:00Z', 'UTC')).toBe('2026-10-18');
    expect(localDate('2026-10-18T03:00:00Z', 'America/New_York')).toBe('2026-10-17');
  });
});

describe('assignOrdersToShows', () => {
  const shows = [
    { city: 'NY', date: '2026-10-17', capacity: 1000 },
    { city: 'LA', date: '2026-10-31', capacity: 800 },
  ];

  it('uses metadata show dates first, then the local order date', () => {
    const orders: SaleOrder[] = [
      // Seeded today but tagged for New York.
      {
        createdAt: '2026-12-03T12:00:00Z',
        showDate: '2026-10-17',
        lineItems: [{ itemId: 'a', quantity: 2 }],
      },
      // Late-night sale in LA, already the next day in UTC.
      {
        createdAt: '2026-11-01T05:00:00Z',
        lineItems: [
          { itemId: 'a', quantity: 1 },
          { itemId: 'b', quantity: 3 },
        ],
      },
      // A sale on a day off.
      { createdAt: '2026-10-20T20:00:00Z', lineItems: [{ itemId: 'a', quantity: 9 }] },
      // A tag for a show no longer on the tour falls back to the order date.
      {
        createdAt: '2026-10-17T20:00:00Z',
        showDate: '2026-01-01',
        lineItems: [{ itemId: 'b', quantity: 1 }],
      },
    ];

    const result = assignOrdersToShows(orders, shows, 'America/Los_Angeles');

    expect(result.shows).toEqual([
      { ...shows[0], sales: { a: 2, b: 1 } },
      { ...shows[1], sales: { a: 1, b: 3 } },
    ]);
    expect(result.unassignedOrders).toBe(1);
  });

  it('leaves shows with no orders without sales', () => {
    expect(assignOrdersToShows([], shows, 'UTC').shows).toEqual(shows);
  });
});

describe('buildForecast', () => {
  it('projects upcoming shows from past sales and prices the shortfall', () => {
    const shows: ShowWithSales[] = [
      { city: 'Past', date: '2025-01-01', capacity: 100, sales: { shirt: 10 } },
      { city: 'Next', date: '2025-02-01', capacity: 100 },
      { city: 'Last', date: '2025-03-01', capacity: 100 },
    ];
    const items = [{ id: 'shirt', name: 'Shirt', price: 25, stock: 15 }];

    const forecast = buildForecast(items, shows, '2025-01-15');
    const [row] = forecast.rows;

    expect(row.cells.map(c => [c.units, c.upcoming, c.covered])).toEqual([
      [10, false, true],
      [10, true, true],
      [10, true, false],
    ]);
    expect(row.finalStock).toBe(-5);
    // 10 sold at the next show, the 5 left at the last one.
    expect(forecast.predictedRevenue).toBe(15 * 25);
    expect(forecast.missedRevenue).toBe(5 * 25);
  });
});

describe('resolveTour', () => {
  it('keeps fixed dates, places relative shows after today, and sorts by date', () => {
    const shows = resolveTour('2026-12-30', [
      { city: 'Later', inDays: 5, capacity: 100 },
      { city: 'Past', date: '2026-10-01', capacity: 200 },
    ]);
    expect(shows).toEqual([
      { city: 'Past', date: '2026-10-01', capacity: 200 },
      { city: 'Later', date: '2027-01-04', capacity: 100 },
    ]);
  });
});
