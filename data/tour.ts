// The tour schedule. Square has no concept of shows, so venues and capacities live here.
//
// A show has either a fixed `date` (YYYY-MM-DD in the Square location's time zone) or
// `inDays`, a number of days after today. Past shows keep their fixed dates, and their
// sales in Square stay tied to them. The upcoming shows are relative, so this example
// tour always has shows ahead of it without anyone editing the dates. For a real tour,
// give every show a fixed date.
export type Show = {
  city: string;
  date: string;
  capacity: number;
};

type TourEntry = { city: string; capacity: number } & ({ date: string } | { inDays: number });

const tour: TourEntry[] = [
  { city: 'Boston', date: '2026-09-12', capacity: 700 },
  { city: 'Philadelphia', date: '2026-09-19', capacity: 500 },
  { city: 'San Francisco', date: '2026-10-03', capacity: 650 },
  { city: 'New York', date: '2026-10-17', capacity: 1000 },
  { city: 'Los Angeles', date: '2026-10-31', capacity: 800 },
  { city: 'Chicago', date: '2026-11-14', capacity: 500 },
  { city: 'Houston', inDays: 8, capacity: 600 },
  { city: 'Miami', inDays: 43, capacity: 400 },
  { city: 'Seattle', inDays: 64, capacity: 800 },
  { city: 'Denver', inDays: 85, capacity: 300 },
  { city: 'Austin', inDays: 99, capacity: 400 },
  { city: 'Portland', inDays: 120, capacity: 200 },
];

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// The tour with every show given a calendar date, sorted by date. A show's date
// identifies it, so two shows must not fall on the same day.
export function resolveTour(today: string, entries: TourEntry[] = tour): Show[] {
  return entries
    .map(({ city, capacity, ...when }) => ({
      city,
      capacity,
      date: 'date' in when ? when.date : addDays(today, when.inDays),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
