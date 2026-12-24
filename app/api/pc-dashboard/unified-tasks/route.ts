import { NextResponse } from 'next/server';
import { loadUnifiedTasksForPcReport, serializeUnifiedTasks } from '@/lib/pc-dashboard/unifiedTasks';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const tasks = await loadUnifiedTasksForPcReport();
    return NextResponse.json({ tasks: serializeUnifiedTasks(tasks) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load PC tasks';
    console.error('[pc-dashboard/unified-tasks]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}