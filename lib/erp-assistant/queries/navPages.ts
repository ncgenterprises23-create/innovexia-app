import { flattenNavPages } from '@/lib/navMenu';

const PROMPTS: Record<string, string[]> = {
  '/pc-dashboard': [
    'How many overdue tasks per user?',
    'Pending checklist today by doer',
    'PC report by system (Delegation, CRM, …)',
  ],
  '/score': ['Weekly score by user', 'Neeraj score breakdown'],
  '/delegation': ['Pending delegations with IDs', 'Create delegation (preview first)'],
  '/checklist': ['Pending checklists user-wise'],
  '/export-fms': ['Export FMS pending at step 5'],
};

export function listErpPagesForAssistant() {
  const pages = flattenNavPages().map((p) => ({
    name: p.name,
    path: p.path,
    examplePrompts: PROMPTS[p.path] || [
      `What is pending on ${p.name}?`,
      `Summarize ${p.name} for this week`,
    ],
  }));
  return { pages, route: '/' };
}