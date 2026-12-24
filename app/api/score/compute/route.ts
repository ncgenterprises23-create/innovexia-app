import { NextResponse } from 'next/server';
import { computeUserScores } from '@/lib/score/computeUserScores';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const result = await computeUserScores({
      dateFrom: searchParams.get('from') || undefined,
      dateTo: searchParams.get('to') || undefined,
      username: searchParams.get('username') || undefined,
      includeItems: searchParams.get('includeItems') === '1',
      chartFilterType: searchParams.get('chartFilterType') || 'week',
    });
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Score compute failed';
    console.error('[score/compute]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}