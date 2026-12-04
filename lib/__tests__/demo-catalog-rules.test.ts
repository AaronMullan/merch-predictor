import type { DemoItem } from '@/data/demo-catalog';
import {
  checkDemoUpload,
  MAX_NAME_LENGTH,
  MAX_VISITOR_ITEMS,
  planReset,
  type CurrentItem,
} from '../demo-catalog-rules';

const baseline: DemoItem[] = [
  {
    id: 'POSTER',
    name: 'Poster',
    variations: [{ id: 'POSTER_V', name: 'Regular', price: 40, stock: 10 }],
  },
  {
    id: 'SHIRT',
    name: 'Shirt',
    variations: [
      { id: 'SHIRT_S', name: 'Small', price: 40, stock: 5 },
      { id: 'SHIRT_M', name: 'Medium', price: 40, stock: 5 },
    ],
  },
];

describe('checkDemoUpload', () => {
  it('allows new items and edits that keep demo variations', () => {
    expect(checkDemoUpload([{ name: 'Mug' }], baseline, 0)).toBeNull();
    expect(
      checkDemoUpload(
        [
          {
            id: 'POSTER',
            name: 'Big Poster',
            hasVariations: false,
            variations: [{ id: 'POSTER_V', name: 'Regular' }],
          },
        ],
        baseline,
        0
      )
    ).toBeNull();
    expect(
      checkDemoUpload(
        [
          {
            id: 'SHIRT',
            name: 'Shirt',
            hasVariations: true,
            variations: [
              { id: 'SHIRT_S', name: 'S' },
              { id: 'SHIRT_M', name: 'M' },
              { id: '#new', name: 'L' },
            ],
          },
        ],
        baseline,
        0
      )
    ).toBeNull();
  });

  it('refuses deleting a demo item', () => {
    expect(
      checkDemoUpload([{ id: 'POSTER', name: 'Poster', isDeleted: true }], baseline, 0)
    ).toMatch("can't be deleted");
  });

  it('allows deleting a visitor item', () => {
    expect(
      checkDemoUpload([{ id: 'VISITOR', name: 'Mug', isDeleted: true }], baseline, 1)
    ).toBeNull();
  });

  it('refuses dropping a demo variation', () => {
    expect(
      checkDemoUpload(
        [
          {
            id: 'SHIRT',
            name: 'Shirt',
            hasVariations: true,
            variations: [{ id: 'SHIRT_S', name: 'Small' }],
          },
        ],
        baseline,
        0
      )
    ).toMatch("can't be removed");
    // Unticking "has variations" keeps only the first one.
    expect(
      checkDemoUpload(
        [
          {
            id: 'SHIRT',
            name: 'Shirt',
            hasVariations: false,
            variations: [
              { id: 'SHIRT_S', name: 'Small' },
              { id: 'SHIRT_M', name: 'Medium' },
            ],
          },
        ],
        baseline,
        0
      )
    ).toMatch("can't be removed");
  });

  it('refuses long names', () => {
    expect(checkDemoUpload([{ name: 'x'.repeat(MAX_NAME_LENGTH + 1) }], baseline, 0)).toMatch(
      'at most'
    );
  });

  it('caps the number of visitor items', () => {
    expect(checkDemoUpload([{ name: 'Mug' }], baseline, MAX_VISITOR_ITEMS - 1)).toBeNull();
    expect(checkDemoUpload([{ name: 'Mug' }], baseline, MAX_VISITOR_ITEMS)).toMatch('at most');
  });
});

describe('planReset', () => {
  const pristine: CurrentItem[] = [
    {
      id: 'POSTER',
      name: 'Poster',
      variations: [{ id: 'POSTER_V', name: 'Regular', priceCents: BigInt(4000) }],
    },
    {
      id: 'SHIRT',
      name: 'Shirt',
      variations: [
        { id: 'SHIRT_S', name: 'Small', priceCents: BigInt(4000) },
        { id: 'SHIRT_M', name: 'Medium', priceCents: BigInt(4000) },
      ],
    },
  ];

  it('does nothing to an untouched catalog', () => {
    expect(planReset(pristine, baseline)).toEqual({
      deleteIds: [],
      restoreIds: [],
      missingIds: [],
    });
  });

  it('deletes visitor items and variations and restores changed demo items', () => {
    const current: CurrentItem[] = [
      { ...pristine[0], name: 'Renamed' },
      {
        ...pristine[1],
        variations: [
          { id: 'SHIRT_S', name: 'Small', priceCents: BigInt(9900) },
          pristine[1].variations[1],
          { id: 'SHIRT_XL', name: 'XL', priceCents: BigInt(4000) },
        ],
      },
      {
        id: 'MUG',
        name: 'Mug',
        variations: [{ id: 'MUG_V', name: 'Regular', priceCents: BigInt(1000) }],
      },
    ];
    expect(planReset(current, baseline)).toEqual({
      deleteIds: ['MUG', 'SHIRT_XL'],
      restoreIds: ['POSTER', 'SHIRT'],
      missingIds: [],
    });
  });

  it('reports demo items that are gone', () => {
    expect(planReset([pristine[1]], baseline).missingIds).toEqual(['POSTER']);
  });
});
