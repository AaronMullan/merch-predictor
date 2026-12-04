import { auth } from '@clerk/nextjs/server';
import { SignInButton } from '@clerk/nextjs';
import { Container } from '@/components/Container';
import { MerchTable } from '@/components/MerchTable';
import { loadForecast } from '@/lib/load-forecast';
import { squareEnvironment } from '@/lib/square';
import { isDemoMode } from '@/lib/demo';

// Square data changes with every sale, so render on each request.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const { userId } = await auth();

  if (!userId && !isDemoMode()) {
    return (
      <Container className="py-8">
        <div className="w-full text-center text-sm">
          Please{' '}
          <SignInButton>
            <button className="text-blue-500 underline hover:cursor-pointer">Sign In</button>
          </SignInButton>{' '}
          in to view the merch table
        </div>
      </Container>
    );
  }

  let data: Awaited<ReturnType<typeof loadForecast>>;
  try {
    data = await loadForecast();
  } catch (error) {
    console.error('Failed to load forecast from Square:', error);
    return (
      <Container className="py-8">
        <p className="text-center text-sm text-red-600">
          Couldn&apos;t load sales from Square. Check SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID.
        </p>
      </Container>
    );
  }

  const { items, shows, today, timeZone, unassignedOrders } = data;

  return (
    <Container className="space-y-4 py-8">
      <p className="text-muted-foreground text-sm">
        Square {squareEnvironment} · today is {today} ({timeZone}) · past shows use sales recorded
        in Square, upcoming shows are predicted from them.
        {unassignedOrders > 0 &&
          ` ${unassignedOrders} completed order${unassignedOrders === 1 ? '' : 's'} on non-show days ${unassignedOrders === 1 ? 'is' : 'are'} left out.`}
      </p>
      {items.length === 0 ? (
        <p className="text-center text-sm">
          No catalog items in Square yet. Add some on the Items page.
        </p>
      ) : (
        <MerchTable items={items} shows={shows} today={today} />
      )}
    </Container>
  );
}
