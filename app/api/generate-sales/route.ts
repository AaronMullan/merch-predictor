import { NextResponse } from 'next/server';
import { resolveTour } from '@/data/tour';
import { localDate } from '@/lib/forecast';
import { expectedOrders, MAX_SEED_ORDERS, seedSales } from '@/lib/seed-sales';
import { isSandbox } from '@/lib/square';
import { fetchLocationTimeZone } from '@/lib/square-data';

export async function POST(request: Request) {
  if (!isSandbox) {
    return NextResponse.json(
      { error: 'Seeding only runs against the Square sandbox' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const showDates: unknown = body?.showDates;
    const buyersPer100 = Number(body?.buyersPer100);

    if (
      !Array.isArray(showDates) ||
      showDates.length === 0 ||
      !Number.isFinite(buyersPer100) ||
      buyersPer100 <= 0 ||
      buyersPer100 > 100
    ) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const today = localDate(new Date(), await fetchLocationTimeZone());
    const shows = resolveTour(today).filter(
      show => showDates.includes(show.date) && show.date < today
    );
    if (shows.length !== new Set(showDates).size) {
      return NextResponse.json(
        { error: 'Every show date must be a past show on the tour' },
        { status: 400 }
      );
    }

    const expected = shows.reduce((sum, show) => sum + expectedOrders(show, buyersPer100), 0);
    if (expected * 1.2 > MAX_SEED_ORDERS) {
      return NextResponse.json(
        {
          error: `That could create more than ${MAX_SEED_ORDERS} orders; pick fewer shows or a lower rate`,
        },
        { status: 400 }
      );
    }

    const results = await seedSales(shows, buyersPer100);
    const created = results.filter(r => r.orderId).length;
    const errors = results.filter(r => r.error).map(r => `${r.showDate}: ${r.error}`);

    return NextResponse.json({ success: errors.length === 0, created, errors });
  } catch (error) {
    console.error('Error generating sales data:', error);
    return NextResponse.json(
      {
        error: 'Failed to generate sales data',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
