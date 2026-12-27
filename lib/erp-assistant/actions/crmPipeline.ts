import {
  createCrmPipeline,
  updateCrmPipeline,
  createCrmPipelineStage,
  updateCrmPipelineStage,
  deleteCrmPipelineStage,
  createCrmOpportunity,
  updateCrmOpportunity,
  batchUpdateCrmOpportunityFields,
  createCrmKit,
  updateCrmKit,
  deleteCrmKit,
  createCrmPipelineNote,
  createCrmScheduledActivity,
  markCrmActivityDone,
  updateCrmScheduledActivity,
  saveSalesPerformancePlannedBatch,
} from '@/lib/crmPipelineSheets';
import { pipelineAccessUsernamesToSheet } from '@/lib/crmPipelineAccess';
import { createO2DOrder } from '@/lib/sheets';
import type { SessionUser } from '../auth';
import { roleAllowed } from '../auth';

const ALLOWED = ['Admin', 'Manager'];

export type CrmPipelineAction =
  | 'create_pipeline'
  | 'update_pipeline'
  | 'add_stage'
  | 'update_stage'
  | 'delete_stage'
  | 'create_opportunity'
  | 'patch_opportunity'
  | 'create_note'
  | 'schedule_activity'
  | 'update_activity'
  | 'mark_activity_done'
  | 'add_kit'
  | 'rename_kit'
  | 'delete_kit'
  | 'save_performance_planned'
  | 'won_with_o2d';

type McpUser = {
  username?: string;
  full_name?: string;
  role_name?: string;
};

function erpUser(user: SessionUser): McpUser {
  return {
    username: user.username,
    full_name: user.full_name,
    role_name: user.role_name,
  };
}

export function previewCrmPipelineAction(
  user: SessionUser,
  body: { action: CrmPipelineAction; payload: Record<string, unknown> }
) {
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Admin or Manager required for CRM Pipeline writes.' };
  }
  return {
    route: '/crm-pipeline',
    action: body.action,
    summary: `CRM Pipeline: ${body.action}`,
    payload: body.payload,
    user: erpUser(user),
    warnings:
      body.action === 'won_with_o2d'
        ? ['Creates O2D order then marks opportunity won — two sheet writes.']
        : undefined,
  };
}

export async function confirmCrmPipelineAction(
  user: SessionUser,
  body: {
    action: CrmPipelineAction;
    payload: Record<string, unknown>;
    confirmed?: boolean;
  }
) {
  if (!body.confirmed) return { error: 'Set confirmed: true after preview approval.' };
  if (!roleAllowed(user.role_name || '', ALLOWED)) {
    return { error: 'Admin or Manager required.' };
  }
  const u = erpUser(user);
  const p = body.payload;

  try {
    switch (body.action) {
      case 'create_pipeline': {
        const pipeline = await createCrmPipeline(
          String(p.name || ''),
          u,
          p.withDefaultStages !== false,
          (p.access_usernames as string[]) || []
        );
        return { success: true, pipeline };
      }
      case 'update_pipeline': {
        const updates: { name?: string; owner_username?: string } = {};
        if (p.name != null) updates.name = String(p.name);
        if (p.access_usernames != null) {
          const list = Array.isArray(p.access_usernames)
            ? (p.access_usernames as string[]).map((x) => String(x).trim()).filter(Boolean)
            : String(p.access_usernames)
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
          updates.owner_username = pipelineAccessUsernamesToSheet(list);
        }
        const pipeline = await updateCrmPipeline(String(p.id), updates);
        return { success: true, pipeline };
      }
      case 'add_stage': {
        const stage = await createCrmPipelineStage(String(p.pipelineId), String(p.name), p.sequence as number);
        return { success: true, stage };
      }
      case 'update_stage': {
        const stage = await updateCrmPipelineStage(String(p.stageId), {
          name: p.name as string | undefined,
          sequence: p.sequence as number | undefined,
        });
        return { success: true, stage };
      }
      case 'delete_stage': {
        await deleteCrmPipelineStage(String(p.stageId), String(p.pipelineId));
        return { success: true };
      }
      case 'create_opportunity': {
        const opportunity = await createCrmOpportunity(p as never, u);
        return { success: true, opportunity };
      }
      case 'patch_opportunity': {
        const { id, batchSubmit, ...updates } = p;
        const result = batchSubmit
          ? await batchUpdateCrmOpportunityFields(String(id), updates, u)
          : await updateCrmOpportunity(String(id), updates as never, u);
        return { success: true, opportunity: result };
      }
      case 'create_note': {
        const payload = p.payload as { text?: string } | undefined;
        const text = String(p.text || payload?.text || '');
        const activity = await createCrmPipelineNote(String(p.opportunityId), text, u);
        return { success: true, activity };
      }
      case 'schedule_activity': {
        const activity = await createCrmScheduledActivity(
          String(p.opportunityId),
          p.activity as never,
          u
        );
        return { success: true, activity };
      }
      case 'update_activity': {
        const activity = await updateCrmScheduledActivity(String(p.activityId), p.updates as never, u);
        return { success: true, activity };
      }
      case 'mark_activity_done': {
        const activity = await markCrmActivityDone(String(p.activityId), u, {
          remark: String(p.remark || ''),
        });
        if (p.scheduleNext) {
          await createCrmScheduledActivity(String(p.opportunityId), p.nextActivity as never, u);
        }
        return { success: true, activity };
      }
      case 'add_kit': {
        const kit = await createCrmKit(String(p.name || ''));
        return { success: true, kit };
      }
      case 'rename_kit': {
        const kit = await updateCrmKit(String(p.id), String(p.name || ''));
        return { success: true, kit };
      }
      case 'delete_kit': {
        await deleteCrmKit(String(p.id));
        return { success: true };
      }
      case 'save_performance_planned': {
        await saveSalesPerformancePlannedBatch({
          pipelineId: String(p.pipelineId),
          yearMonth: String(p.yearMonth),
          records: (p.records as never[]) || [],
          updatedBy: u.username,
        });
        return { success: true };
      }
      case 'won_with_o2d': {
        await createO2DOrder(p.o2d as never);
        const opportunity = await updateCrmOpportunity(String(p.opportunityId), { outcome: 'won' }, u);
        return { success: true, opportunity };
      }
      default:
        return { error: `Unsupported action: ${body.action}` };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'CRM action failed' };
  }
}