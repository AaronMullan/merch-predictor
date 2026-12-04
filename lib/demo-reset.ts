import { randomUUID } from 'node:crypto';
import type { Square } from 'square';
import { demoCatalog } from '@/data/demo-catalog';
import { planReset, type CurrentItem, type ResetPlan } from './demo-catalog-rules';
import { getLocationId, squareClient } from './square';

async function listCatalogItems(): Promise<Square.CatalogObject.Item[]> {
  const items: Square.CatalogObject.Item[] = [];
  for await (const obj of await squareClient.catalog.list({ types: 'ITEM' })) {
    if (obj.type === 'ITEM' && !obj.isDeleted) {
      items.push(obj);
    }
  }
  return items;
}

function toCurrentItem(item: Square.CatalogObject.Item): CurrentItem {
  return {
    id: item.id,
    version: item.version ?? undefined,
    name: item.itemData?.name ?? '',
    variations: (item.itemData?.variations ?? [])
      .filter((v): v is Square.CatalogObject.ItemVariation => v.type === 'ITEM_VARIATION')
      .map(v => ({
        id: v.id,
        version: v.version ?? undefined,
        name: v.itemVariationData?.name ?? '',
        priceCents: v.itemVariationData?.priceMoney?.amount ?? null,
      })),
  };
}

// Items visitors have added on top of the demo catalog.
export async function countVisitorItems(): Promise<number> {
  const baselineIds = new Set(demoCatalog.map(item => item.id));
  return (await listCatalogItems()).filter(item => !baselineIds.has(item.id)).length;
}

// Puts the sandbox catalog back to data/demo-catalog.ts: deletes items and variations
// visitors added, restores names and prices of the demo items, and sets their stock.
// Sales history is left alone (completed Square orders can't be changed).
export async function resetDemoCatalog(): Promise<ResetPlan & { stockSet: number }> {
  const current = (await listCatalogItems()).map(toCurrentItem);
  const plan = planReset(current, demoCatalog);

  if (plan.deleteIds.length > 0) {
    await squareClient.catalog.batchDelete({ objectIds: plan.deleteIds });
  }

  if (plan.restoreIds.length > 0) {
    // Re-read so versions are current after any variation deletes.
    const fresh = new Map((await listCatalogItems()).map(item => [item.id, toCurrentItem(item)]));
    const objects: Square.CatalogObject[] = plan.restoreIds.map(id => {
      const base = demoCatalog.find(item => item.id === id)!;
      const now = fresh.get(id)!;
      return {
        type: 'ITEM',
        id,
        version: now.version,
        itemData: {
          name: base.name,
          variations: base.variations.map(bv => ({
            type: 'ITEM_VARIATION',
            id: bv.id,
            version: now.variations.find(v => v.id === bv.id)?.version,
            presentAtAllLocations: true,
            itemVariationData: {
              itemId: id,
              name: bv.name,
              pricingType: 'FIXED_PRICING',
              priceMoney: { amount: BigInt(Math.round(bv.price * 100)), currency: 'USD' },
              trackInventory: true,
            },
          })),
        },
      };
    });
    await squareClient.catalog.batchUpsert({
      idempotencyKey: randomUUID(),
      batches: [{ objects }],
    });
  }

  const locationId = getLocationId();
  const occurredAt = new Date().toISOString();
  const missing = new Set(plan.missingIds);
  const changes: Square.InventoryChange[] = demoCatalog
    .filter(item => !missing.has(item.id))
    .flatMap(item =>
      item.variations.map(v => ({
        type: 'PHYSICAL_COUNT' as const,
        physicalCount: {
          referenceId: randomUUID(),
          catalogObjectId: v.id,
          state: 'IN_STOCK' as const,
          locationId,
          quantity: String(v.stock),
          occurredAt,
        },
      }))
    );
  if (changes.length > 0) {
    await squareClient.inventory.batchCreateChanges({
      idempotencyKey: randomUUID(),
      changes,
      ignoreUnchangedCounts: true,
    });
  }

  return { ...plan, stockSet: changes.length };
}
