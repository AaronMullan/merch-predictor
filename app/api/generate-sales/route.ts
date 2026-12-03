import { createSalesData } from '@/lib/create-sales-data';
import { NextResponse } from 'next/server';
import { Square } from 'square';

const serializeMoney = (money?: Square.Money) =>
  money ? { amount: money.amount?.toString() ?? '0', currency: money.currency } : undefined;

export async function POST(request: Request) {
  try {
    const salesData = await request.json();

    if (!salesData || !salesData.startDate || !salesData.endDate || !salesData.averageSalesPerDay) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const results = await createSalesData(salesData);

    // Square returns money amounts as BigInt, which JSON can't serialize.
    const processedResults = results.map(result => {
      if ('error' in result) {
        return { error: result.error };
      }
      const { order, payment } = result;

      return {
        order: {
          id: order?.id,
          createdAt: order?.createdAt,
          updatedAt: order?.updatedAt,
          state: order?.state,
          totalMoney: serializeMoney(order?.totalMoney),
          lineItems: (order?.lineItems || []).map(item => ({
            name: item.name,
            quantity: item.quantity,
            catalogObjectId: item.catalogObjectId,
            basePriceMoney: serializeMoney(item.basePriceMoney),
          })),
        },
        payment: {
          id: payment?.id,
          createdAt: payment?.createdAt,
          updatedAt: payment?.updatedAt,
          status: payment?.status,
          amountMoney: serializeMoney(payment?.amountMoney),
        },
      };
    });

    return NextResponse.json({ success: true, results: processedResults });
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
