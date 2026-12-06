import type { DemoItem } from '@/data/demo-catalog';

// Limits on what signed-in visitors can do to the demo catalog. Pure functions so they can
// be tested without Square.

export const MAX_NAME_LENGTH = 60;
export const MAX_VISITOR_ITEMS = 20;

// The shape /api/upload-items receives (see lib/create-catalog-items.ts).
export type UploadItem = {
  id?: string;
  name?: unknown;
  isDeleted?: boolean;
  hasVariations?: boolean;
  variations?: { id?: string; name?: unknown }[];
};

// Returns a reason to refuse the upload, or null if it's allowed.
export function checkDemoUpload(
  items: UploadItem[],
  baseline: DemoItem[],
  visitorItemCount: number
): string | null {
  const baselineById = new Map(baseline.map(item => [item.id, item]));
  let newItems = 0;

  for (const item of items) {
    const names = [item.name, ...(item.variations ?? []).map(v => v.name)];
    if (names.some(name => typeof name === 'string' && name.trim().length > MAX_NAME_LENGTH)) {
      return `Names can be at most ${MAX_NAME_LENGTH} characters in the demo`;
    }

    const base = item.id ? baselineById.get(item.id) : undefined;
    if (!item.id || item.id.startsWith('#')) {
      newItems++;
      continue;
    }
    if (!base) {
      continue;
    }
    if (item.isDeleted) {
      return `"${base.name}" is part of the demo catalog and can't be deleted`;
    }
    // An item saved without variations keeps only its first variation.
    const sent = item.variations ?? [];
    const keptIds = new Set((item.hasVariations ? sent : sent.slice(0, 1)).map(v => v.id));
    if (base.variations.some(v => !keptIds.has(v.id))) {
      return `"${base.name}" is part of the demo catalog, so its original variations can't be removed`;
    }
  }

  if (visitorItemCount + newItems > MAX_VISITOR_ITEMS) {
    return `The demo holds at most ${MAX_VISITOR_ITEMS} added items; they are cleared every night`;
  }
  return null;
}

// What the nightly reset has to do, given the catalog as it is now.
export type CurrentItem = {
  id: string;
  version?: bigint;
  name: string;
  variations: { id: string; version?: bigint; name: string; priceCents: bigint | null }[];
};

export type ResetPlan = {
  deleteIds: string[]; // visitor items and visitor-added variations of demo items
  restoreIds: string[]; // demo items whose name, variations or prices changed
  missingIds: string[]; // demo items that are gone (can't be restored under the same id)
};

export function planReset(current: CurrentItem[], baseline: DemoItem[]): ResetPlan {
  const currentById = new Map(current.map(item => [item.id, item]));
  const baselineIds = new Set(baseline.map(item => item.id));
  const plan: ResetPlan = { deleteIds: [], restoreIds: [], missingIds: [] };

  for (const item of current) {
    if (!baselineIds.has(item.id)) {
      plan.deleteIds.push(item.id);
    }
  }

  for (const base of baseline) {
    const item = currentById.get(base.id);
    if (!item) {
      plan.missingIds.push(base.id);
      continue;
    }
    const baseVariationIds = new Set(base.variations.map(v => v.id));
    for (const v of item.variations) {
      if (!baseVariationIds.has(v.id)) {
        plan.deleteIds.push(v.id);
      }
    }
    const changed =
      item.name !== base.name ||
      base.variations.some(bv => {
        const v = item.variations.find(cv => cv.id === bv.id);
        return !v || v.name !== bv.name || v.priceCents !== BigInt(Math.round(bv.price * 100));
      });
    if (changed) {
      plan.restoreIds.push(base.id);
    }
  }

  return plan;
}
