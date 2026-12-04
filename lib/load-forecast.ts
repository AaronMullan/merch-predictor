import { resolveTour } from '@/data/tour';
import { assignOrdersToShows, localDate } from './forecast';
import { fetchCompletedOrders, fetchForecastItems, fetchLocationTimeZone } from './square-data';

// Everything the dashboard needs, read live from Square.
export async function loadForecast() {
  const timeZone = await fetchLocationTimeZone();
  const today = localDate(new Date(), timeZone);
  const tour = resolveTour(today);
  const firstShow = tour[0];
  // A day of slack so an order from early on the first show's local date is not cut off.
  const since = firstShow
    ? new Date(Date.parse(`${firstShow.date}T00:00:00Z`) - 24 * 60 * 60 * 1000).toISOString()
    : new Date().toISOString();

  const [items, orders] = await Promise.all([fetchForecastItems(), fetchCompletedOrders(since)]);
  const { shows, unassignedOrders } = assignOrdersToShows(orders, tour, timeZone);

  return { items, shows, today, timeZone, unassignedOrders };
}
