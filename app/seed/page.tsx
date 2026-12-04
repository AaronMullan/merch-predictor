import { auth } from '@clerk/nextjs/server';
import { SeedForm } from '@/components/SeedForm';
import { canSeed } from '@/lib/demo';
import { resolveTour } from '@/data/tour';
import { localDate } from '@/lib/forecast';
import { isSandbox } from '@/lib/square';
import { fetchLocationTimeZone } from '@/lib/square-data';

export const dynamic = 'force-dynamic';

export default async function SeedPage() {
  if (!isSandbox) {
    return (
      <p className="py-8 text-center text-sm">
        Seeding creates fake payments, so it only runs against the Square sandbox.
      </p>
    );
  }

  const { userId } = await auth();
  if (!canSeed(userId)) {
    return (
      <p className="py-8 text-center text-sm">
        Seeded sales are permanent Square orders, so in this demo only the site owner can add them.
      </p>
    );
  }

  const today = localDate(new Date(), await fetchLocationTimeZone());
  const pastShows = resolveTour(today).filter(show => show.date < today);

  return (
    <div className="py-8">
      <div className="mx-auto flex flex-col items-center gap-8">
        <h1 className="text-3xl font-bold">Seed Sandbox Sales</h1>
        <div className="w-full space-y-8">
          <SeedForm pastShows={pastShows} />
        </div>
      </div>
    </div>
  );
}
