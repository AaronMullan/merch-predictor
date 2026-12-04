import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { canSeed, isDemoMode } from '@/lib/demo';

// Pages and API routes that read or write the Square account.
const isSquareRoute = createRouteMatcher(['/items(.*)', '/seed(.*)', '/api(.*)']);

// In demo mode these are public: the forecast, its JSON API and the catalog list.
const isPublicRead = createRouteMatcher(['/items', '/api/forecast', '/api/catalog-items(.*)']);

// Seeding creates completed orders, which Square can't delete, so the nightly reset can't
// undo it. In demo mode only admins may seed. The /seed page shows its own message.
const isSeedApi = createRouteMatcher(['/api/generate-sales(.*)']);

// The cron route checks CRON_SECRET itself.
const isCronRoute = createRouteMatcher(['/api/cron(.*)']);

export default clerkMiddleware(async (auth, req) => {
  if (isCronRoute(req) || !isSquareRoute(req)) {
    return;
  }

  const demo = isDemoMode();
  const isRead = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
  if (demo && isRead && isPublicRead(req)) {
    return;
  }

  await auth.protect();

  if (isSeedApi(req)) {
    const { userId } = await auth();
    if (!canSeed(userId)) {
      return NextResponse.json(
        { error: 'Seeding is limited to the site owner in the demo' },
        { status: 403 }
      );
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
