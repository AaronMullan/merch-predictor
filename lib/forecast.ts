import type { Show } from '@/data/tour';

// Units sold per item, keyed by item id.
export type SalesByItem = Record<string, number>;

export type ShowWithSales = Show & { sales?: SalesByItem };

export type ForecastItem = {
  id: string;
  name: string;
  price: number; // dollars
  stock: number; // current count in Square
};

// A completed order reduced to what the forecast needs.
export type SaleOrder = {
  createdAt: string; // ISO timestamp
  showDate?: string; // set by the seed page, since Square cannot backdate orders
  lineItems: { itemId: string; quantity: number }[];
};

// The calendar date (YYYY-MM-DD) of an instant in a given IANA time zone.
export function localDate(instant: Date | string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(instant));
}

// Groups order line items by show. An order belongs to the show named in its showDate,
// otherwise to the show on the order's local date. Orders that match no show are counted
// as unassigned and left out of the forecast.
export function assignOrdersToShows(
  orders: SaleOrder[],
  shows: Show[],
  timeZone: string
): { shows: ShowWithSales[]; unassignedOrders: number } {
  const salesByDate = new Map<string, SalesByItem>(shows.map(show => [show.date, {}]));
  let unassignedOrders = 0;

  for (const order of orders) {
    const date =
      order.showDate && salesByDate.has(order.showDate)
        ? order.showDate
        : localDate(order.createdAt, timeZone);
    const sales = salesByDate.get(date);
    if (!sales) {
      unassignedOrders++;
      continue;
    }
    for (const { itemId, quantity } of order.lineItems) {
      sales[itemId] = (sales[itemId] ?? 0) + quantity;
    }
  }

  return {
    shows: shows.map(show => {
      const sales = salesByDate.get(show.date)!;
      return Object.keys(sales).length > 0 ? { ...show, sales } : { ...show };
    }),
    unassignedOrders,
  };
}

// Average units sold per head of venue capacity, per item, across shows with sales.
// Every show that sold anything counts towards every item's capacity, so a show where an
// item sold zero pulls its average down instead of being skipped.
export const calculateAverageSalesPerCapacity = (shows: ShowWithSales[]) => {
  const totalSales: { [key: string]: number } = {};
  let totalCapacity = 0;

  shows.forEach(show => {
    if (!show.sales || Object.keys(show.sales).length === 0) return;
    totalCapacity += show.capacity;
    Object.entries(show.sales).forEach(([item, sales]) => {
      totalSales[item] = (totalSales[item] ?? 0) + sales;
    });
  });

  const averages: { [key: string]: number } = {};
  Object.entries(totalSales).forEach(([item, sales]) => {
    averages[item] = sales / totalCapacity;
  });

  return averages;
};

// Projected units for one item at one show; 0 for items with no sales history.
export const predictSales = (
  itemId: string,
  show: Show,
  averages: { [key: string]: number }
): number => Math.round(show.capacity * (averages[itemId] ?? 0));

// Walks upcoming shows (on or after today) in date order, subtracting projected sales
// from the current stock. stockByShow holds the stock on hand going into each show.
export const calculateRemainingStock = (
  itemId: string,
  shows: Show[],
  today: string,
  averages: { [key: string]: number },
  initialStock: number
) => {
  let remainingStock = initialStock;
  const stockByShow: { [date: string]: number } = {};

  const sortedShows = [...shows].sort((a, b) => a.date.localeCompare(b.date));

  sortedShows.forEach(show => {
    if (show.date >= today) {
      const predictedSales = predictSales(itemId, show, averages);
      stockByShow[show.date] = remainingStock;
      remainingStock -= predictedSales;
    }
  });

  return { stockByShow, finalStock: remainingStock };
};

export type ItemForecast = {
  item: ForecastItem;
  cells: { show: ShowWithSales; upcoming: boolean; units: number; covered: boolean }[];
  finalStock: number;
  missedRevenue: number;
  predictedRevenue: number;
};

// Everything the forecast table shows, computed once.
export function buildForecast(items: ForecastItem[], shows: ShowWithSales[], today: string) {
  const sortedShows = [...shows].sort((a, b) => a.date.localeCompare(b.date));
  const averages = calculateAverageSalesPerCapacity(sortedShows.filter(s => s.date < today));

  const rows: ItemForecast[] = items.map(item => {
    const { stockByShow, finalStock } = calculateRemainingStock(
      item.id,
      sortedShows,
      today,
      averages,
      item.stock
    );
    let predictedRevenue = 0;
    const cells = sortedShows.map(show => {
      const upcoming = show.date >= today;
      if (!upcoming) {
        return { show, upcoming, units: show.sales?.[item.id] ?? 0, covered: true };
      }
      const units = predictSales(item.id, show, averages);
      const stockBefore = stockByShow[show.date];
      const covered = stockBefore >= units;
      // Only the units still in stock can be sold; the shortfall shows up as missed revenue.
      predictedRevenue += Math.max(0, Math.min(units, stockBefore)) * item.price;
      return { show, upcoming, units, covered };
    });
    const missedRevenue = finalStock < 0 ? Math.abs(finalStock) * item.price : 0;
    return { item, cells, finalStock, missedRevenue, predictedRevenue };
  });

  return {
    shows: sortedShows,
    rows,
    predictedRevenue: rows.reduce((sum, row) => sum + row.predictedRevenue, 0),
    missedRevenue: rows.reduce((sum, row) => sum + row.missedRevenue, 0),
  };
}
