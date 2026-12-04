import { NextResponse } from 'next/server';
import { isDemoMode } from '@/lib/demo';
import { resetDemoCatalog } from '@/lib/demo-reset';

// Called nightly by Vercel Cron (vercel.json), which sends CRON_SECRET as a bearer token.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDemoMode()) {
    return NextResponse.json({ error: 'The reset only runs in demo mode' }, { status: 403 });
  }

  try {
    const result = await resetDemoCatalog();
    if (result.missingIds.length > 0) {
      console.error('Demo catalog items are missing from Square:', result.missingIds);
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('Demo reset failed:', error);
    return NextResponse.json({ error: 'Demo reset failed' }, { status: 500 });
  }
}
