import { flattenNavPages } from '@/lib/navMenu';

export type ErpPageEntry = {
  path: string;
  label: string;
  readTools: string[];
  createTools?: string[];
  examplePrompts: string[];
};

/** MCP tool names grouped by ERP route — used by list_erp_pages and onboarding. */
export const ERP_PAGE_REGISTRY: ErpPageEntry[] = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    readTools: ['get_erp_dashboard_summary'],
    examplePrompts: ['Today attendance snapshot', 'Open helpdesk count', 'Task overview'],
  },
  {
    path: '/pc-dashboard',
    label: 'PC Dashboard',
    readTools: ['get_pc_task_summary', 'list_pc_tasks', 'get_task_details'],
    examplePrompts: ['How many overdue tasks per user?', 'Pending checklist today by doer'],
  },
  {
    path: '/score',
    label: 'Score',
    readTools: ['get_score_report', 'get_score_user_detail'],
    examplePrompts: ['Weekly score by user', 'Score breakdown for one user'],
  },
  {
    path: '/fms-doer-alignment',
    label: 'FMS Doer Alignment',
    readTools: ['get_fms_doer_alignment'],
    examplePrompts: ['Doer alignment matrix', 'Who is assigned to which FMS step'],
  },
  {
    path: '/attendance',
    label: 'Attendance',
    readTools: ['query_attendance'],
    createTools: ['preview_create_attendance_punch', 'confirm_create_attendance_punch'],
    examplePrompts: ['Attendance this week', 'Who is on leave today'],
  },
  {
    path: '/delegation',
    label: 'Delegations',
    readTools: ['list_delegations'],
    createTools: ['preview_create_delegation', 'confirm_create_delegation'],
    examplePrompts: ['Pending delegations', 'Create delegation preview'],
  },
  {
    path: '/checklist',
    label: 'Checklist',
    readTools: ['list_checklists'],
    createTools: ['preview_create_checklist', 'confirm_create_checklist'],
    examplePrompts: ['Pending checklists user-wise'],
  },
  {
    path: '/todo',
    label: 'Todo',
    readTools: ['list_todos'],
    createTools: ['preview_create_todo', 'confirm_create_todo'],
    examplePrompts: ['My todos due today'],
  },
  {
    path: '/helpdesk',
    label: 'HelpDesk',
    readTools: ['list_helpdesk_tickets', 'get_helpdesk_ticket'],
    createTools: ['preview_create_helpdesk', 'confirm_create_helpdesk'],
    examplePrompts: ['Open helpdesk tickets', 'Create support ticket'],
  },
  {
    path: '/crm',
    label: 'CRM FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['CRM FMS pending step 3', 'List CRM FMS records'],
  },
  {
    path: '/crm-pipeline',
    label: 'CRM Pipeline',
    readTools: [
      'get_crm_pipeline_dashboard',
      'get_crm_pipeline_five_for_three',
      'get_crm_pipeline_sales_performance',
      'inspect_crm_pipeline_sales_performance_cell',
      'list_crm_pipeline_opportunities',
      'get_crm_pipeline_catalog',
      'list_crm_pipeline_activities',
      'list_crm_pipeline_kits',
      'get_crm_pipeline_opportunity',
    ],
    createTools: [
      'preview_crm_pipeline_action',
      'confirm_crm_pipeline_action',
    ],
    examplePrompts: [
      'Sales performance today only',
      'Move opportunity to next stage',
      'Five-for-3 this month',
      'Mark lead won with O2D',
    ],
  },
  {
    path: '/costing',
    label: 'Costing',
    readTools: ['query_costing'],
    createTools: ['preview_create_costing', 'confirm_create_costing'],
    examplePrompts: ['Search costing items'],
  },
  {
    path: '/o2d',
    label: 'O2D',
    readTools: ['list_o2d_orders'],
    createTools: ['preview_create_o2d', 'confirm_create_o2d'],
    examplePrompts: ['Pending O2D orders', 'Create O2D order'],
  },
  {
    path: '/collection',
    label: 'Collection',
    readTools: ['query_collection_ledger'],
    examplePrompts: ['Collection ledger outstanding'],
  },
  {
    path: '/payable',
    label: 'Payable',
    readTools: ['query_payable_ledger'],
    examplePrompts: ['Payable follow-ups'],
  },
  {
    path: '/client-complain',
    label: 'Client Complain',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Client complain pending'],
  },
  {
    path: '/Dealer_Kit',
    label: 'Dealer_Kit',
    readTools: ['query_dealer_kit'],
    createTools: ['preview_create_dealer_kit', 'confirm_create_dealer_kit'],
    examplePrompts: ['Dealer kit plans', 'Dealer tracking'],
  },
  {
    path: '/nbd',
    label: 'NBD',
    readTools: ['list_nbd_records'],
    createTools: ['preview_create_nbd', 'confirm_create_nbd'],
    examplePrompts: ['NBD list search', 'Create NBD lead'],
  },
  {
    path: '/nbd-incoming',
    label: 'NBD Incoming',
    readTools: ['list_nbd_incoming'],
    createTools: ['preview_create_nbd_incoming', 'confirm_create_nbd_incoming'],
    examplePrompts: ['Incoming NBD leads'],
  },
  {
    path: '/crr',
    label: 'CRR',
    readTools: ['list_crr_records'],
    createTools: ['preview_create_crr', 'confirm_create_crr'],
    examplePrompts: ['CRR follow-ups'],
  },
  {
    path: '/production',
    label: 'Production',
    readTools: ['query_production'],
    createTools: ['preview_create_production_entry', 'confirm_create_production_entry'],
    examplePrompts: ['Daily production this week'],
  },
  {
    path: '/machine-breakdown',
    label: 'Machine Breakdown',
    readTools: ['list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Open machine breakdowns'],
  },
  {
    path: '/scrap-sales',
    label: 'Scrap Sales',
    readTools: ['query_scrap_sales'],
    createTools: ['preview_create_scrap_sales', 'confirm_create_scrap_sales'],
    examplePrompts: ['Scrap sales this month'],
  },
  {
    path: '/purchase-fms',
    label: 'Purchase FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Purchase FMS pending'],
  },
  {
    path: '/factory-requirements',
    label: 'Factory Requirement',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Factory requirements pending'],
  },
  {
    path: '/diy-requirement-fms',
    label: 'Diy Requirement FMS',
    readTools: ['list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['DIY requirements list'],
  },
  {
    path: '/fms-product-search',
    label: 'New Product Search FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Product search FMS pending'],
  },
  {
    path: '/product-fms',
    label: 'New Product Requirement FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Product FMS pending'],
  },
  {
    path: '/job-work',
    label: 'Job Work',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Job work pending step'],
  },
  {
    path: '/rm-defects',
    label: 'RM Defects',
    readTools: ['list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['RM defects open'],
  },
  {
    path: '/rm-audit-stock',
    label: 'RM Audit Stock',
    readTools: ['query_rm_audit_stock'],
    createTools: ['preview_create_rm_audit', 'confirm_create_rm_audit'],
    examplePrompts: ['RM audit vs live stock'],
  },
  {
    path: '/export-fms',
    label: 'Export FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Export FMS pending at step 5'],
  },
  {
    path: '/export-enquiry',
    label: 'Export Enquiry',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Export enquiry pending'],
  },
  {
    path: '/igst-refund',
    label: 'IGST Refund',
    readTools: ['list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['IGST refund cases'],
  },
  {
    path: '/import-fms',
    label: 'Import FMS',
    readTools: ['query_fms_pending', 'list_fms_records'],
    createTools: ['preview_create_fms_record', 'confirm_create_fms_record'],
    examplePrompts: ['Import FMS pending'],
  },
  {
    path: '/ims-rm',
    label: 'IMS RM',
    readTools: [
      'get_ims_summary',
      'get_ims_ui_actions',
      'list_ims_item_catalog',
      'query_ims_inventory',
      'get_ims_item_detail',
      'query_ims_live_stock_compare',
    ],
    createTools: [
      'preview_submit_ims_party_details',
      'confirm_submit_ims_party_details',
      'preview_edit_ims_party_details',
      'confirm_edit_ims_party_details',
      'preview_confirm_ims_order',
      'confirm_confirm_ims_order',
    ],
    examplePrompts: [
      'Which RM below max level?',
      'Edit party details for item X (party, MOQ, consumption, max level)',
      'Confirm RM order on Ready To Order',
    ],
  },
  {
    path: '/ims-fg',
    label: 'IMS FG',
    readTools: [
      'get_ims_summary',
      'get_ims_ui_actions',
      'list_ims_item_catalog',
      'query_ims_inventory',
      'get_ims_item_detail',
      'query_ims_live_stock_compare',
    ],
    createTools: [
      'preview_submit_ims_party_details',
      'confirm_submit_ims_party_details',
      'preview_edit_ims_party_details',
      'confirm_edit_ims_party_details',
      'preview_confirm_ims_order',
      'confirm_confirm_ims_order',
    ],
    examplePrompts: [
      'FG live stock low',
      'Edit party for Tent 3×3 Blue — all fields',
      'Confirm FG ready to order',
    ],
  },
  {
    path: '/client-interface',
    label: 'Client Interface',
    readTools: ['query_client_interface'],
    examplePrompts: ['Client interface rows'],
  },
  {
    path: '/users',
    label: 'Users',
    readTools: ['list_erp_users'],
    createTools: ['preview_create_user', 'confirm_create_user'],
    examplePrompts: ['List ERP users'],
  },
  {
    path: '/notifications',
    label: 'Notifications',
    readTools: ['list_notifications'],
    examplePrompts: ['Recent notifications'],
  },
];

const registryByPath = new Map(ERP_PAGE_REGISTRY.map((e) => [e.path, e]));

export function getErpPageRegistry(): ErpPageEntry[] {
  const nav = flattenNavPages();
  const paths = new Set(nav.map((p) => p.path));
  const merged: ErpPageEntry[] = [];
  for (const p of nav) {
    const reg = registryByPath.get(p.path);
    if (reg) {
      merged.push({ ...reg, label: p.name });
    } else {
      merged.push({
        path: p.path,
        label: p.name,
        readTools: ['query_fms_pending', 'list_fms_records'],
        examplePrompts: [`What is pending on ${p.name}?`],
      });
    }
  }
  for (const e of ERP_PAGE_REGISTRY) {
    if (!paths.has(e.path) && e.path === '/notifications') merged.push(e);
  }
  return merged;
}