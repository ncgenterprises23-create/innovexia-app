import { NextRequest, NextResponse } from 'next/server';
import {
  getCrmBoardBundle,
  createCrmOpportunity,
  updateCrmOpportunity,
  batchUpdateCrmOpportunityFields,
  isSheetsQuotaError,
  getCrmOpportunityById,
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
    const mine = request.nextUrl.searchParams.get('mine') || undefined;
    const outcome = request.nextUrl.searchParams.get('outcome') || 'open';
    const { opportunities, openActivitiesByOpp } = await getCrmBoardBundle(pipelineId, {
      outcome,
      mine,
    });
    return NextResponse.json({ opportunities, openActivities: openActivitiesByOpp });
  } catch (error: unknown) {
    console.error('Outsource CRM GET opportunities:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    if (isSheetsQuotaError(error)) {
      return NextResponse.json({ error: SHEETS_RATE_LIMIT_MSG }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to fetch opportunities' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { user, ...data } = body;
    if (!data.pipeline_id || !data.stage_id) {
      return NextResponse.json({ error: 'pipeline_id and stage_id are required' }, { status: 400 });
    }
    await assertOutsourcePipelineAccess(String(data.pipeline_id), String(user?.username || ''));
    const opportunity = await createCrmOpportunity(data, user);
    return NextResponse.json({ opportunity });
  } catch (error: unknown) {
    console.error('Outsource CRM POST opportunity:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Failed to create opportunity' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, user, batchSubmit, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }
    const existing = await getCrmOpportunityById(String(id));
    if (!existing?.pipeline_id) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
    }
    await assertOutsourcePipelineAccess(String(existing.pipeline_id), String(user?.username || ''));
    const result = batchSubmit
      ? await batchUpdateCrmOpportunityFields(id, updates, user)
      : await updateCrmOpportunity(id, updates, user);
    return NextResponse.json({ opportunity: result });
  } catch (error: unknown) {
    console.error('Outsource CRM PATCH opportunity:', error);
    if (error instanceof Error && error.message === 'Access denied') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update opportunity' },
      { status: 500 }
    );
  }
}