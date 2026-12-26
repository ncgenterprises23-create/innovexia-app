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
  '/ims-rm': [
    'Which raw materials are below max level?',
    'Ready to order list in IMS RM',
    'Party and MOQ for item X in IMS RM',
    'Confirmed RM orders recent',
  ],
  '/ims-fg': [
    'Finish goods live stock below max level',
    'IMS FG ready to order items',
    'Live stock vs transit for FG item Y',
    'Party details for FG SKU Z',
  ],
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