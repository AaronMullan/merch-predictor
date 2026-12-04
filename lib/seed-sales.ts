import { randomUUID } from 'crypto';
import type { Square } from 'square';
import type { Show } from '@/data/tour';
import { getLocationId, isSandbox, squareClient } from './square';

// Keeps one request to a few hundred Square calls.
export const MAX_SEED_ORDERS = 250;

export type SeedRequest = {
  showDates: string[];
  buyersPer100: number; // share of the audience that buys something
};

// Expected number of orders for a show; the actual count varies by ±20%.
export const expectedOrders = (show: Show, buyersPer100: number) =>
  Math.round((show.capacity * buyersPer100) / 100);

const pickWeighted = <T>(entries: { value: T; weight: number }[]): T => {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let r = Math.random() * total;
  for (const entry of entries) {
    r -= entry.weight;
    if (r <= 0) return entry.value;
  }
  return entries[entries.length - 1].value;
};

// Runs tasks with a small concurrency limit so a seed run finishes in reasonable time
// without tripping Square's rate limits.
async function runPool<T>(tasks: (() => Promise<T>)[], limit = 4): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]();
    }
  });
  await Promise.all(workers);
  return results;
}

export type SeedResult = { showDate: string; orderId?: string; error?: string };

// Creates paid sandbox orders for past shows. Square stamps orders with the time they
// are created and cannot backdate them, so each order carries the show's date in
// metadata.show_date and the forecast groups sales by that.
export async function seedSales(shows: Show[], buyersPer100: number): Promise<SeedResult[]> {
  if (!isSandbox) {
    throw new Error('Seeding creates fake payments and only runs against the Square sandbox');
  }
  const locationId = getLocationId();

  const catalog = await squareClient.catalog.searchItems({ enabledLocationIds: [locationId] });
  const items = (catalog.items ?? []).filter(
    (obj): obj is Square.CatalogObject.Item => obj.type === 'ITEM'
  );
  const variations = items.flatMap(item =>
    (item.itemData?.variations ?? []).filter(
      (v): v is Square.CatalogObject.ItemVariation => v.type === 'ITEM_VARIATION'
    )
  );
  if (variations.length === 0) {
    throw new Error('No catalog item variations found to generate sales for');
  }

  // Give each item a popularity for this run so items sell at different rates.
  const weighted = variations.map(v => ({ value: v.id, weight: 1 + Math.random() * 4 }));

  const tasks = shows.flatMap(show => {
    const count = Math.round(expectedOrders(show, buyersPer100) * (0.8 + Math.random() * 0.4));
    return Array.from({ length: count }, () => async (): Promise<SeedResult> => {
      try {
        const lineCount = Math.random() < 0.7 ? 1 : 2;
        const quantities = new Map<string, number>();
        for (let i = 0; i < lineCount; i++) {
          const id = pickWeighted(weighted);
          quantities.set(id, (quantities.get(id) ?? 0) + (Math.random() < 0.8 ? 1 : 2));
        }

        const { order } = await squareClient.orders.create({
          idempotencyKey: randomUUID(),
          order: {
            locationId,
            metadata: { show_date: show.date },
            lineItems: [...quantities].map(([catalogObjectId, quantity]) => ({
              catalogObjectId,
              quantity: quantity.toString(),
            })),
          },
        });
        if (!order?.id || !order.totalMoney) {
          throw new Error('Square returned no order');
        }

        await squareClient.payments.create({
          sourceId: 'cnon:card-nonce-ok', // Square's sandbox test card nonce
          idempotencyKey: randomUUID(),
          amountMoney: order.totalMoney,
          orderId: order.id,
          locationId,
        });

        return { showDate: show.date, orderId: order.id };
      } catch (error) {
        console.error(`Error creating sale for ${show.date}:`, error);
        return {
          showDate: show.date,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    });
  });

  return runPool(tasks);
}
