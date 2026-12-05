import {
  getCrmPipelines,
  userCanAccessCrmPipeline,
} from '@/lib/crmPipelineOutsourceSheets';

export async function assertOutsourcePipelineAccess(
  pipelineId: string,
  username: string
): Promise<void> {
  const mine = String(username || '').trim();
  if (!mine || !pipelineId) {
    throw new Error('Access denied');
  }
  const all = await getCrmPipelines();
  const pipeline = all.find((p) => String(p.id) === String(pipelineId));
  if (!pipeline || !userCanAccessCrmPipeline(pipeline, mine, false)) {
    throw new Error('Access denied');
  }
}