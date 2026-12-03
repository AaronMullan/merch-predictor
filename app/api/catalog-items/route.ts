import { Square, SquareClient, SquareEnvironment } from 'square';
import { NextResponse } from 'next/server';
import dotenv from 'dotenv';

dotenv.config();

const client = new SquareClient({
  token: process.env.SQUARE_ACCESS_TOKEN,
  environment: SquareEnvironment.Sandbox,
});

export async function GET() {
  try {
    const response = await client.catalog.list({
      types: 'ITEM',
    });

    const items = (response.data || []).filter(
      (obj): obj is Square.CatalogObject.Item => obj.type === 'ITEM'
    );
    const variationsOf = (item: Square.CatalogObject.Item) =>
      (item.itemData?.variations || []).filter(
        (obj): obj is Square.CatalogObject.ItemVariation => obj.type === 'ITEM_VARIATION'
      );

    // Get inventory counts for all variations
    const variationIds = items.flatMap(item => variationsOf(item).map(variation => variation.id));

    const inventoryResponse = await client.inventory.batchGetCounts({
      catalogObjectIds: variationIds,
    });

    // Create a map of variation IDs to their inventory counts
    const inventoryCounts = new Map<string, string>();
    if (inventoryResponse.data) {
      for (const count of inventoryResponse.data) {
        const catalogObjectId = count.catalogObjectId;
        if (
          typeof catalogObjectId === 'string' &&
          count.quantity !== null &&
          count.quantity !== undefined
        ) {
          inventoryCounts.set(catalogObjectId, count.quantity);
        }
      }
    }

    // Process the results to handle BigInt values
    const processedItems = items.map(item => ({
      id: item.id,
      type: item.type,
      updatedAt: item.updatedAt || '',
      version: item.version?.toString(),
      isDeleted: item.isDeleted || false,
      itemData: item.itemData
        ? {
            name: item.itemData.name || '',
            description: item.itemData.description,
            variations: variationsOf(item).map(variation => ({
              id: variation.id,
              type: variation.type,
              itemVariationData: variation.itemVariationData
                ? {
                    name: variation.itemVariationData.name || '',
                    sku: variation.itemVariationData.sku,
                    priceMoney: variation.itemVariationData.priceMoney
                      ? {
                          amount: variation.itemVariationData.priceMoney.amount?.toString() || '0',
                          currency: variation.itemVariationData.priceMoney.currency || 'USD',
                        }
                      : undefined,
                    inventory: inventoryCounts.get(variation.id) || '0',
                  }
                : undefined,
            })),
          }
        : undefined,
    }));

    return NextResponse.json({ items: processedItems });
  } catch (error) {
    console.error('Error fetching catalog items:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch catalog items',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
