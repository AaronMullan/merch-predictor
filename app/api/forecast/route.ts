import { NextResponse } from 'next/server';
import { buildForecast } from '@/lib/forecast';
import { loadForecast } from '@/lib/load-forecast';
import { isDemoMode } from '@/lib/demo';

export const dynamic = 'force-dynamic';

// The forecast as JSON, for the native-merchinator app. In demo mode it is public and
// readable from any origin; otherwise middleware requires a signed-in user.
function headers(): HeadersInit {
  return isDemoMode() ? { 'Access-Control-Allow-Origin': '*' } : {};
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: { ...headers(), 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
  });
}

export async function GET() {
  try {
    const { items, shows, today, timeZone, unassignedOrders } = await loadForecast();
    const forecast = buildForecast(items, shows, today);
    return NextResponse.json(
      {
        today,
        timeZone,
        unassignedOrders,
        shows: forecast.shows.map(({ city, date, capacity }) => ({
          city,
          date,
          capacity,
          upcoming: date >= today,
        })),
        rows: forecast.rows.map(row => ({
          id: row.item.id,
          name: row.item.name,
          price: row.item.price,
          stock: row.item.stock,
          // One entry per show, in the same order as `shows`: units sold for past shows,
          // predicted units for upcoming ones, and whether stock covers them.
          cells: row.cells.map(({ units, covered }) => ({ units, covered })),
          finalStock: row.finalStock,
          predictedRevenue: row.predictedRevenue,
          missedRevenue: row.missedRevenue,
        })),
        predictedRevenue: forecast.predictedRevenue,
        missedRevenue: forecast.missedRevenue,
      },
      { headers: headers() }
    );
  } catch (error) {
    console.error('Failed to load forecast from Square:', error);
    return NextResponse.json(
      { error: 'Failed to load forecast' },
      { status: 500, headers: headers() }
    );
  }
}
