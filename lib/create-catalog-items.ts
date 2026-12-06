import { v4 as uuidv4 } from 'uuid';
import { Square } from 'square';
import { getLocationId, squareClient as client } from './square';

// What the item form posts to /api/upload-items. Numbers can arrive as strings from form
// inputs, so they're parsed here.
export type UploadVariation = {
  id?: string;
  version?: string | number;
  name?: unknown;
  sku?: string;
  price?: string | number;
  inventory?: string | number;
};

export type UploadItemInput = {
  id?: string;
  version?: string | number;
  name?: unknown;
  isDeleted?: boolean;
  basePrice?: string | number;
  baseInventory?: string | number;
  hasVariations?: boolean;
  variations?: UploadVariation[];
};

type ValidItem = UploadItemInput & { name: string };

export type CreateCatalogResult =
  | Square.BatchUpsertCatalogObjectsResponse
  | Square.DeleteCatalogObjectResponse
  | { error: unknown };

const hasName = <T extends { name?: unknown }>(value: T): value is T & { name: string } =>
  typeof value.name === 'string' && value.name.trim() !== '';

const toNumber = (value: string | number | undefined) => parseFloat(String(value ?? '')) || 0;
const toCount = (value: string | number | undefined) => parseInt(String(value ?? ''), 10) || 0;
const cents = (dollars: number) => BigInt(Math.round(dollars * 100));
const toVersion = (version: string | number | undefined) => (version ? BigInt(version) : undefined);

function variationObject(
  id: string,
  version: bigint | undefined,
  name: string,
  sku: string,
  price: number
): Square.CatalogObject {
  return {
    type: 'ITEM_VARIATION',
    id,
    version,
    presentAtAllLocations: true,
    itemVariationData: {
      name,
      sku,
      pricingType: 'FIXED_PRICING',
      priceMoney: { amount: cents(price), currency: 'USD' },
      trackInventory: true,
    },
  };
}

function itemObject(item: ValidItem): Square.CatalogObject {
  const name = item.name.trim();
  const basePrice = toNumber(item.basePrice);

  const variations =
    item.hasVariations && item.variations?.length
      ? item.variations.filter(hasName).map(variation => {
          const variationName = variation.name.trim();
          return variationObject(
            variation.id || `#${uuidv4()}`,
            toVersion(variation.version),
            variationName,
            variation.sku || `SKU-${variationName}`,
            toNumber(variation.price) || basePrice
          );
        })
      : [
          // Keep an existing single variation's id: past sales point at it.
          variationObject(
            item.variations?.[0]?.id || `#${uuidv4()}`,
            toVersion(item.variations?.[0]?.version),
            'Regular',
            `SKU-${name}-regular`,
            basePrice
          ),
        ];

  return {
    type: 'ITEM',
    id: item.id || `#${uuidv4()}`,
    version: toVersion(item.version),
    itemData: { name, variations },
  };
}

// Creates, updates or deletes Square catalog items, then sets each variation's stock.
export async function createCatalogItems(items: UploadItemInput[]): Promise<CreateCatalogResult[]> {
  const validItems = items.filter(hasName);
  if (validItems.length === 0) {
    throw new Error('No valid items to process');
  }

  const locationId = getLocationId();
  const results: CreateCatalogResult[] = [];

  for (const item of validItems) {
    if (item.isDeleted) {
      try {
        results.push(await client.catalog.object.delete({ objectId: item.id ?? '' }));
      } catch (error) {
        console.error('Error deleting catalog object:', error);
        results.push({ error });
      }
      continue;
    }

    const object = itemObject(item);
    const result = await client.catalog.batchUpsert({
      idempotencyKey: uuidv4(),
      batches: [{ objects: [object] }],
    });
    results.push(result);

    // Wait a moment for the catalog items to be fully created/updated
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Find the item we just created/updated, to get its variations' real ids
    const catalogResponse = await client.catalog.searchItems({
      enabledLocationIds: [locationId],
      productTypes: ['REGULAR'],
      limit: 100,
      sortOrder: 'DESC', // Most recent first
    });
    const name = item.name.trim();
    const created = catalogResponse.items?.find(
      (found): found is Square.CatalogObject.Item =>
        found.type === 'ITEM' && found.itemData?.name === name
    );
    if (!created) {
      console.error(`Could not find "${name}" in the catalog after saving it`);
      continue;
    }

    const inventoryChanges: Square.InventoryChange[] = (created.itemData?.variations ?? []).map(
      variation => {
        const variationName =
          variation.type === 'ITEM_VARIATION' ? variation.itemVariationData?.name : undefined;
        const count = item.hasVariations
          ? toCount(item.variations?.find(v => v.name === variationName)?.inventory)
          : toCount(item.baseInventory);
        return {
          type: 'PHYSICAL_COUNT',
          physicalCount: {
            referenceId: uuidv4(),
            catalogObjectId: variation.id,
            state: 'IN_STOCK',
            locationId,
            quantity: count.toString(),
            occurredAt: new Date().toISOString(),
          },
        };
      }
    );

    if (inventoryChanges.length > 0) {
      try {
        await client.inventory.batchCreateChanges({
          idempotencyKey: uuidv4(),
          changes: inventoryChanges,
          ignoreUnchangedCounts: true,
        });
      } catch (error) {
        console.error(`Failed to update inventory for "${name}":`, error);
      }
    }
  }

  return results;
}
