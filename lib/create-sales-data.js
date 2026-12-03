import { SquareClient, SquareEnvironment } from 'square';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

const client = new SquareClient({
  token: process.env.SQUARE_ACCESS_TOKEN,
  environment: SquareEnvironment.Sandbox,
});

const DAY_MS = 1000 * 60 * 60 * 24;

// Creates paid sandbox orders for randomly chosen catalog item variations.
// Square stamps each order with the time it is created and has no way to backdate it,
// so the date range only sets how many days' worth of orders to create.
export async function createSalesData(salesData) {
  const { startDate, endDate, averageSalesPerDay } = salesData;
  const start = new Date(startDate);
  const end = new Date(endDate);
  // Inclusive of both dates, matching the count shown in the confirmation dialog.
  const totalDays = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
  const results = [];

  const catalogResponse = await client.catalog.searchItems({
    enabledLocationIds: [process.env.SQUARE_LOCATION_ID],
  });

  // Orders reference item variations, not items.
  const variations = (catalogResponse.items || []).flatMap(item =>
    (item.itemData?.variations || []).filter(v => v.type === 'ITEM_VARIATION')
  );
  if (variations.length === 0) {
    throw new Error('No catalog item variations found to generate sales for');
  }

  for (let day = 0; day < totalDays; day++) {
    // Random variation between 50% and 150% of the average
    const salesForDay = Math.floor(averageSalesPerDay * (0.5 + Math.random()));

    for (let j = 0; j < salesForDay; j++) {
      try {
        const variation = variations[Math.floor(Math.random() * variations.length)];
        const quantity = Math.floor(Math.random() * 3) + 1; // 1 to 3

        const { order } = await client.orders.create({
          idempotencyKey: uuidv4(),
          order: {
            locationId: process.env.SQUARE_LOCATION_ID,
            lineItems: [{ quantity: quantity.toString(), catalogObjectId: variation.id }],
          },
        });

        const { payment } = await client.payments.create({
          sourceId: 'cnon:card-nonce-ok', // Square's sandbox test card nonce
          idempotencyKey: uuidv4(),
          amountMoney: order.totalMoney,
          orderId: order.id,
          locationId: process.env.SQUARE_LOCATION_ID,
        });

        results.push({ order, payment });
      } catch (error) {
        console.error('Error creating sale:', error);
        results.push({ error: error.message });
      }
    }
  }

  return results;
}
