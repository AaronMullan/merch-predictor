// The catalog the public demo is reset to every night (see lib/demo-reset.ts).
//
// These are object ids in the demo's Square sandbox account. Sales seeded for past shows
// point at these variation ids, and a deleted Square object can't be brought back under
// the same id, so in demo mode these items can be edited but not deleted. Pointing the app
// at another sandbox account means replacing this list with that account's items.
export type DemoVariation = { id: string; name: string; price: number; stock: number };
export type DemoItem = { id: string; name: string; variations: DemoVariation[] };

export const demoCatalog: DemoItem[] = [
  {
    id: 'A4DQ3AO47HDXGD7FYZ7D4NKB',
    name: 'Tour Poster',
    variations: [{ id: 'IAJDKGGL52BOOGBLSXLRQ7RT', name: 'Regular', price: 40, stock: 120 }],
  },
  {
    id: 'V4IRGJ6ACAMII63FN3DZKHHV',
    name: 'Drum Sticks',
    variations: [{ id: 'L35XRLRDUURBV4N4I5FRIVUM', name: 'Regular', price: 30, stock: 30 }],
  },
  {
    id: 'BCOXFOIXC2A7M6DNLPSVFKXR',
    name: 'Supremas T-shirt',
    variations: [
      { id: 'AYI5QZWF3Q5LJH45QL7RNR3E', name: 'Small', price: 40, stock: 25 },
      { id: 'WB3XPIWIG5S23LKWTGNXYHTX', name: 'Medium', price: 40, stock: 90 },
    ],
  },
];
