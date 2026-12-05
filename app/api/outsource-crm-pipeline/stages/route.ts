import { NextRequest, NextResponse } from 'next/server';
import {
  getCrmPipelineStages,
  createCrmPipelineStage,
  updateCrmPipelineStage,
  deleteCrmPipelineStage,
  isSheetsQuotaError,
} from '@/lib/crmPipelineOutsourceSheets';
import { assertOutsourcePipelineAccess } from '@/lib/crmPipelineOutsourceApiAuth';

const SHEETS_RATE_LIMIT_MSG =
  'Google Sheets rate limit reached. Wait about a minute, then refresh the page.';

export async function GET(request: NextRequest) {
  try {
    const pipelineId = request.nextUrl.searchParams.get('pipelineId');
    const username = request.nextUrl.searchParams.get('username') || '';
    if (!pipelineId) {
      return NextResponse.json({ error: 'pipelineId is required' }, { status: 400 });
    }
    await assertOutsourcePipelineAccess(pipelineId, username);
    const stages = await getCrmPipelineStages(pipelineId);
    return NextResponse.json({ stages });
  } catch (error: unknown) {
    console.error('Outsource CRM GET stages:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    if (isSheetsQuotaError(error)) {
      return NextResponse.json({ error: SHEETS_RATE_LIMIT_MSG }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to fetch stages' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { pipelineId, name, sequence, user } = await request.json();
    if (!pipelineId || !name?.trim()) {
      return NextResponse.json({ error: 'pipelineId and name are required' }, { status: 400 });
    }
    await assertOutsourcePipelineAccess(pipelineId, String(user?.username || ''));
    const stage = await createCrmPipelineStage(pipelineId, name.trim(), sequence);
    return NextResponse.json({ stage });
  } catch (error: unknown) {
    console.error('Outsource CRM POST stage:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create stage' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { stageId, pipelineId, action, name, sequence, user } = body;
    if (!stageId) {
      return NextResponse.json({ error: 'stageId is required' }, { status: 400 });
    }
  if (pipelineId) {
      await assertOutsourcePipelineAccess(pipelineId, String(user?.username || ''));
    }
    if (action === 'delete') {
      if (!pipelineId) {
        return NextResponse.json({ error: 'pipelineId is required' }, { status: 400 });
      }
      await deleteCrmPipelineStage(stageId, pipelineId);
      return NextResponse.json({ ok: true });
    }
    const updates: { name?: string; sequence?: number } = {};
    if (name !== undefined && name !== null && String(name).trim() !== '') {
      updates.name = String(name).trim();
    }
    if (sequence !== undefined && sequence !== null && Number.isFinite(Number(sequence))) {
      updates.sequence = Number(sequence);
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }
    const stage = await updateCrmPipelineStage(stageId, updates);
    return NextResponse.json({ stage });
  } catch (error: unknown) {
    console.error('Outsource CRM PATCH stage:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update stage' },
      { status: 500 }
    );
  }
}