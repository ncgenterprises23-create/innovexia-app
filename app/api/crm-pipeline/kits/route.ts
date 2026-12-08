import { NextRequest, NextResponse } from 'next/server';
import {
  createCrmKit,
  deleteCrmKit,
  getCrmKitCatalog,
  isSheetsQuotaError,
  updateCrmKit,
} from '@/lib/crmPipelineSheets';

const SHEETS_RATE_LIMIT_MSG =
  'Google Sheets rate limit reached. Wait about a minute, then refresh the page.';

function kitErrorResponse(error: unknown, fallback: string) {
  if (isSheetsQuotaError(error)) {
    return NextResponse.json({ error: SHEETS_RATE_LIMIT_MSG }, { status: 503 });
  }
  const message = error instanceof Error ? error.message : fallback;
  const badRequest =
    message.includes('required') ||
    message.includes('comma') ||
    message.includes('already') ||
    message.includes('not found');
  return NextResponse.json({ error: message }, { status: badRequest ? 400 : 500 });
}

export async function GET() {
  try {
    const kits = await getCrmKitCatalog();
    return NextResponse.json({ kits });
  } catch (error: unknown) {
    console.error('CRM pipeline GET kits:', error);
    return kitErrorResponse(error, 'Failed to fetch kits');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const kit = await createCrmKit(String(body?.name ?? ''));
    return NextResponse.json({ kit });
  } catch (error: unknown) {
    console.error('CRM pipeline POST kit:', error);
    return kitErrorResponse(error, 'Failed to create kit');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Kit id is required' }, { status: 400 });
    }
    const kit = await updateCrmKit(id, String(body?.name ?? ''));
    return NextResponse.json({ kit });
  } catch (error: unknown) {
    console.error('CRM pipeline PATCH kit:', error);
    return kitErrorResponse(error, 'Failed to update kit');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const id = String(body?.id ?? request.nextUrl.searchParams.get('id') ?? '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Kit id is required' }, { status: 400 });
    }
    await deleteCrmKit(id);
    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error('CRM pipeline DELETE kit:', error);
    return kitErrorResponse(error, 'Failed to delete kit');
  }
}