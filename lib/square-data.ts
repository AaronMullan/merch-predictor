import type { Square } from 'square';
import type { ForecastItem, SaleOrder } from './forecast';
import { getLocationId, squareClient } from './square';

const ITEM_VARIATION = 'ITEM_VARIATION';

// One forecast row per item variation, with its price and current stock at our location.
export async function fetchForecastItems(): Promise<ForecastItem[]> {
  const locationId = getLocationId();
  const items: Square.CatalogObject.Item[] = [];
  for await (const obj of await squareClient.catalog.list({ types: 'ITEM' })) {
    if (obj.type === 'ITEM' && !obj.isDeleted) {
      items.push(obj);
    }
  }

  const variations = items.flatMap(item => {
    const all = (item.itemData?.variations ?? []).filter(
      (v): v is Square.CatalogObject.ItemVariation => v.type === ITEM_VARIATION
    );
    return all.map(variation => {
      const variationName = variation.itemVariationData?.name ?? '';
      const itemName = item.itemData?.name ?? 'Unnamed item';
      // Square names a single variation "Regular"; leave it out of the label.
      const name =
        all.length === 1 && (variationName === '' || variationName === 'Regular')
          ? itemName
          : `${itemName} (${variationName})`;
      const cents = variation.itemVariationData?.priceMoney?.amount;
      return { id: variation.id, name, price: cents ? Number(cents) / 100 : 0 };
    });
  });

  const stock = new Map<string, number>();
  if (variations.length > 0) {
    const counts = await squareClient.inventory.batchGetCounts({
      catalogObjectIds: variations.map(v => v.id),
      locationIds: [locationId],
      states: ['IN_STOCK'],
    });
    for await (const count of counts) {
      if (count.catalogObjectId && count.quantity != null) {
        stock.set(count.catalogObjectId, Number(count.quantity));
      }
    }
  }

  return variations.map(v => ({ ...v, stock: stock.get(v.id) ?? 0 }));
}

// Completed orders at our location created on or after `since` (an ISO timestamp).
export async function fetchCompletedOrders(since: string): Promise<SaleOrder[]> {
  const locationId = getLocationId();
  const orders: SaleOrder[] = [];
  let cursor: string | undefined;

  do {
    const response = await squareClient.orders.search({
      locationIds: [locationId],
      cursor,
      limit: 500,
      query: {
        filter: {
          stateFilter: { states: ['COMPLETED'] },
          dateTimeFilter: { createdAt: { startAt: since } },
        },
        sort: { sortField: 'CREATED_AT', sortOrder: 'ASC' },
      },
    });
    for (const order of response.orders ?? []) {
      orders.push({
        createdAt: order.createdAt ?? '',
        showDate: order.metadata?.show_date ?? undefined,
        lineItems: (order.lineItems ?? [])
          // Custom-amount lines have no catalog item to forecast.
          .filter(line => line.catalogObjectId)
          .map(line => ({ itemId: line.catalogObjectId!, quantity: Number(line.quantity) })),
      });
    }
    cursor = response.cursor ?? undefined;
  } while (cursor);

  return orders;
}

export async function fetchLocationTimeZone(): Promise<string> {
  const { location } = await squareClient.locations.get({ locationId: getLocationId() });
  return location?.timezone || 'UTC';
}
