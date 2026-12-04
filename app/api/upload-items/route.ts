import { createCatalogItems } from '@/lib/create-catalog-items';
import { demoCatalog } from '@/data/demo-catalog';
import { isDemoMode } from '@/lib/demo';
import { checkDemoUpload } from '@/lib/demo-catalog-rules';
import { countVisitorItems } from '@/lib/demo-reset';
import { NextResponse } from 'next/server';
import { Square } from 'square';

type UpsertResult = Awaited<ReturnType<typeof createCatalogItems>>[number];

const serializeMoney = (money?: Square.Money | null) =>
  money
    ? { amount: money.amount?.toString() ?? '0', currency: money.currency || 'USD' }
    : undefined;

// Square returns versions and money amounts as BigInt, which JSON can't serialize.
function serializeObject(obj: Square.CatalogObject) {
  const processedObj = {
    type: obj.type,
    id: obj.id,
    updatedAt: obj.updatedAt,
    version: obj.version?.toString(),
    isDeleted: obj.isDeleted,
    presentAtAllLocations: obj.presentAtAllLocations,
    presentAtLocationIds: obj.presentAtLocationIds,
    absentAtLocationIds: obj.absentAtLocationIds,
  };

  if (obj.type !== 'ITEM' || !obj.itemData) {
    return processedObj;
  }

  const variations = (obj.itemData.variations || []).filter(
    (v): v is Square.CatalogObject.ItemVariation =>
      v.type === 'ITEM_VARIATION' && Boolean(v.itemVariationData)
  );

  return {
    ...processedObj,
    itemData: {
      name: obj.itemData.name || '',
      variations: variations.map(variation => ({
        type: variation.type,
        id: variation.id,
        itemVariationData: {
          name: variation.itemVariationData?.name || '',
          sku: variation.itemVariationData?.sku || '',
          priceMoney: serializeMoney(variation.itemVariationData?.priceMoney),
        },
      })),
    },
  };
}

function serializeResult(result: UpsertResult) {
  if ('error' in result) {
    return {
      error: result.error instanceof Error ? result.error.message : String(result.error),
    };
  }
  // A batch upsert returns the upserted objects; a delete returns only ids, which are plain strings.
  return 'objects' in result
    ? { errors: result.errors, objects: result.objects?.map(serializeObject) }
    : { errors: result.errors };
}

export async function POST(request: Request) {
  try {
    const { items } = await request.json();

    if (!items || !Array.isArray(items)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    if (isDemoMode()) {
      const refusal = checkDemoUpload(items, demoCatalog, await countVisitorItems());
      if (refusal) {
        return NextResponse.json({ error: refusal }, { status: 403 });
      }
    }

    const results = await createCatalogItems(items);

    return NextResponse.json({ success: true, results: results.map(serializeResult) });
  } catch (error) {
    console.error('Error uploading items:', error);
    return NextResponse.json(
      {
        error: 'Failed to upload items',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
