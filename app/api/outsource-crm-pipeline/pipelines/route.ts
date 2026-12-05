import { NextRequest, NextResponse } from 'next/server';
import {
  getCrmPipelines,
  createCrmPipeline,
  updateCrmPipeline,
  filterCrmPipelinesForUser,
  parsePipelineAccessUsernames,
  pipelineAccessUsernamesToSheet,
  userCanManageCrmPipeline,
  isSheetsQuotaError,
} from '@/lib/crmPipelineOutsourceSheets';

const SHEETS_RATE_LIMIT_MSG =
  'Google Sheets rate limit reached. Wait about a minute, then refresh the page.';

function normalizeRole(role?: string): string {
  return String(role || '').trim().toLowerCase();
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username') || '';
    const all = await getCrmPipelines();
    const pipelines = filterCrmPipelinesForUser(all, username, false);
    return NextResponse.json({ pipelines });
  } catch (error: unknown) {
    console.error('Outsource CRM GET pipelines:', error);
    if (isSheetsQuotaError(error)) {
      return NextResponse.json({ error: SHEETS_RATE_LIMIT_MSG }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to fetch pipelines' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, user, withDefaultStages } = body;
    const username = String(user?.username || '').trim();
    const role = normalizeRole(user?.role_name || user?.role);
    if (!username || role !== 'outsource') {
      return NextResponse.json({ error: 'Only outsource users can create pipelines here' }, { status: 403 });
    }
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Pipeline name is required' }, { status: 400 });
    }
    const pipeline = await createCrmPipeline(name.trim(), user, withDefaultStages !== false, [username]);
    return NextResponse.json({ pipeline });
  } catch (error) {
    console.error('Outsource CRM POST pipeline:', error);
    return NextResponse.json({ error: 'Failed to create pipeline' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, name, access_usernames, user } = body;
    if (!id) {
      return NextResponse.json({ error: 'Pipeline id is required' }, { status: 400 });
    }
    const username = String(user?.username || '').trim();
    const all = await getCrmPipelines({ forceRefresh: true });
    const existing = all.find((p) => String(p.id) === String(id));
    if (!existing) {
      return NextResponse.json({ error: 'Pipeline not found' }, { status: 404 });
    }
    if (!userCanManageCrmPipeline(existing, username, false)) {
      return NextResponse.json({ error: 'You cannot edit this pipeline' }, { status: 403 });
    }

    const updates: { name?: string; owner_username?: string } = {};
    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return NextResponse.json({ error: 'Pipeline name is required' }, { status: 400 });
      }
      updates.name = trimmed;
    }
    if (access_usernames !== undefined) {
      let accessList: string[] = [];
      if (Array.isArray(access_usernames)) {
        accessList = access_usernames.map((u: unknown) => String(u).trim()).filter(Boolean);
      } else {
        accessList = String(access_usernames)
          .split(',')
          .map((u) => u.trim())
          .filter(Boolean);
      }
      const sheetValue = pipelineAccessUsernamesToSheet(accessList);
      if (!parsePipelineAccessUsernames({ owner_username: sheetValue }).length) {
        return NextResponse.json({ error: 'At least one user with access is required' }, { status: 400 });
      }
      if (
        !parsePipelineAccessUsernames({ owner_username: sheetValue }).some(
          (u) => u.toLowerCase() === username.toLowerCase()
        )
      ) {
        return NextResponse.json(
          { error: 'You cannot remove your own access from this pipeline' },
          { status: 400 }
        );
      }
      updates.owner_username = sheetValue;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    const pipeline = await updateCrmPipeline(String(id), updates);
    return NextResponse.json({ pipeline });
  } catch (error) {
    console.error('Outsource CRM PATCH pipeline:', error);
    return NextResponse.json({ error: 'Failed to update pipeline' }, { status: 500 });
  }
}