import { parseDateString, parseSheetDate } from '@/lib/dateUtils';
import type { UserData, DelegationData, ChecklistData, StepConfig, UserScore, ScoreComputeContext } from './types';

export function calculateUserScores(
  ctx: ScoreComputeContext,
  usersList: UserData[],
  delegationsList: DelegationData[],
  checklistsList: ChecklistData[],
  o2dList: any[], o2dCfg: StepConfig[],
  crmList: any[], crmCfg: StepConfig[],
  complList: any[], complCfg: StepConfig[],
  purchList: any[], purchCfg: StepConfig[],
  factList: any[], factCfg: StepConfig[],
  jwList: any[], jwCfg: StepConfig[],
  rmdList: any[], rmdCfg: StepConfig[],
  exportList: any[], exportCfg: StepConfig[],
  salesEnquiryList: any[], salesEnquiryCfg: StepConfig[],
  collList: any[], collectDoer: string,
  payList: any[], payDoer: string
): UserScore[] {
    const isTaskInRange = (due_date?: string, updated_at?: string, status?: string, customFrom?: Date, customTo?: Date) => {
        if ((!ctx.dateRange.from || !ctx.dateRange.to) && !customFrom) return true;
        const fromDate = customFrom || new Date(ctx.dateRange.from);
        const toDate = customTo || new Date(ctx.dateRange.to);
        fromDate.setHours(0, 0, 0, 0);
        toDate.setHours(23, 59, 59, 999);

        if (due_date) {
            const dDate = parseDateString(due_date);
            if (dDate && dDate >= fromDate && dDate <= toDate) return true;
        }
        // Only check updated_at if the task is Completed
        if (updated_at && status?.toLowerCase() === 'completed') {
            const uDate = parseDateString(updated_at);
            if (uDate && uDate >= fromDate && uDate <= toDate) return true;
        }
        return false;
    };

    const getChartPeriods = (fType: string, dRange: { from: string, to: string }) => {
        if (!dRange.from || !dRange.to) return [];
        const from = new Date(dRange.from);
        const to = new Date(dRange.to);
        const periods: { from: Date, to: Date, label: string }[] = [];

        if (fType === 'week') {
            for (let i = 0; i < 7; i++) {
                const start = new Date(from);
                start.setDate(from.getDate() + i);
                start.setHours(0, 0, 0, 0);
                const end = new Date(start);
                end.setHours(23, 59, 59, 999);
                periods.push({ from: start, to: end, label: start.toLocaleDateString('en-US', { weekday: 'short' }) });
            }
        } else if (fType === 'month') {
            let current = new Date(from);
            let weekNum = 1;
            while (current <= to) {
                const start = new Date(current);
                const end = new Date(current);
                end.setDate(current.getDate() + 6);
                if (end > to) end.setTime(to.getTime());
                end.setHours(23, 59, 59, 999);

                periods.push({
                    from: start,
                    to: end,
                    label: `W${weekNum} - ${start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
                });
                current.setDate(current.getDate() + 7);
                weekNum++;
            }
        } else {
            const diffDays = Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays > 45) {
                let current = new Date(from.getFullYear(), from.getMonth(), 1);
                while (current <= to) {
                    const start = new Date(current);
                    const end = new Date(current.getFullYear(), from.getMonth() + 1, 0);
                    end.setHours(23, 59, 59, 999);
                    periods.push({ from: start, to: end, label: start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) });
                    current.setMonth(current.getMonth() + 1);
                }
            } else {
                let current = new Date(from);
                while (current <= to) {
                    const start = new Date(current);
                    const end = new Date(current);
                    end.setDate(current.getDate() + 6);
                    if (end > to) end.setTime(to.getTime());
                    end.setHours(23, 59, 59, 999);
                    periods.push({ from: start, to: end, label: `${start.getDate()}/${start.getMonth() + 1}` });
                    current.setDate(current.getDate() + 7);
                }
            }
        }
        return periods;
    };

    const isOnTime = (due_date?: string, updated_at?: string, status?: string) => {
        if (!due_date || !updated_at || status?.toLowerCase() !== 'completed') return false;
        const dDate = parseDateString(due_date);
        const uDate = parseDateString(updated_at);
        if (!dDate || !uDate) return false;
        return uDate.getTime() <= dDate.getTime();
    };

        const filteredUsers = usersList.filter(user => user.username.toLowerCase().includes(ctx.searchQuery.toLowerCase()));

        // Helper to check if a date string is in range
        const isDateInRange = (dateStr: string | null) => {
            if (!dateStr) return false;
            if (!ctx.dateRange.from || !ctx.dateRange.to) return true;
            const date = new Date(dateStr);
            const from = new Date(ctx.dateRange.from);
            const to = new Date(ctx.dateRange.to);
            from.setHours(0, 0, 0, 0);
            to.setHours(23, 59, 59, 999);
            return date >= from && date <= to;
        };

        const processFmsData = (user: UserData, dataList: any[], configList: StepConfig[], maxSteps: number = 11) => {
            const items: any[] = [];
            dataList.forEach(order => {
                const itemsToProcess = Array.isArray(order.items) ? order.items : [order];
                itemsToProcess.forEach((item: any) => {
                    for (let i = 1; i <= maxSteps; i++) {
                        const stepConfig = configList.find(c => c.step === i);
                        if (stepConfig && stepConfig.doerName.trim().toLowerCase() === user.username.trim().toLowerCase()) {
                            const itemKeys = Object.keys(item);
                            const plannedKey = itemKeys.find(k => k.toLowerCase() === `planned_${i}`);
                            const actualKey = itemKeys.find(k => k.toLowerCase() === `actual_${i}`);

                            const plannedRaw = plannedKey ? item[plannedKey] : undefined;
                            const actualRaw = actualKey ? item[actualKey] : undefined;

                            const plannedDate = parseSheetDate(plannedRaw);
                            const actualDate = parseSheetDate(actualRaw);

                            if ((plannedDate && isDateInRange(plannedDate)) || (actualDate && isDateInRange(actualDate))) {
                                let status: 'Pending' | 'On Time' | 'Delayed' = 'Pending';
                                if (!actualDate) {
                                    status = 'Pending';
                                } else {
                                    if (plannedDate) {
                                        const plannedEnd = new Date(plannedDate);
                                        // plannedEnd.setHours(23, 59, 59, 999); // Use exact time now as per user request
                                        status = new Date(actualDate).getTime() <= plannedEnd.getTime() ? 'On Time' : 'Delayed';
                                    } else {
                                        status = 'On Time';
                                    }
                                }

                                if (plannedDate || actualDate) {
                                    items.push({
                                        id: item.id || order.id,
                                        party_name: order.party_name || item.party_name || order.client_name || item.clientName || order.vendor_name || item.vendorName || item.materialName || 'Item',
                                        step_number: i,
                                        step_name: stepConfig.stepName,
                                        planned_date: plannedDate,
                                        actual_date: actualDate,
                                        status: status,
                                        doer_name: stepConfig.doerName
                                    });
                                }
                            }
                        }
                    }
                });
            });

            const completed = items.filter(it => it.actual_date);
            const onTime = items.filter(it => it.status === 'On Time');

            return { total: items.length, completed: completed.length, onTime: onTime.length, items };
        };

        const processCollectionData = (user: UserData, collectionList: any[], doerName: string) => {
            const items: any[] = [];
            if (!doerName || user.username.trim().toLowerCase() !== doerName.trim().toLowerCase()) {
                return { total: 0, completed: 0, onTime: 0, items: [] };
            }

            const rangeTo = ctx.dateRange.to ? new Date(ctx.dateRange.to) : new Date();
            rangeTo.setHours(23, 59, 59, 999);

            collectionList.forEach(record => {
                const followups = (record['Follow Up'] || []).sort((a: any, b: any) => {
                    const tA = (a.timestamp === 'Legacy' || !a.timestamp) ? 0 : new Date(a.timestamp).getTime();
                    const tB = (b.timestamp === 'Legacy' || !b.timestamp) ? 0 : new Date(b.timestamp).getTime();
                    return tB - tA; // Newest first
                });
                const initialDueDate = record['1 Day Before Due Date'];

                // 1. COUNT ALL COMPLETED AND PENDING TASKS FROM "FOLLOW UP" SHEET
                followups.forEach((fu: any) => {
                    const actualDate = (fu.timestamp === 'Legacy' || !fu.timestamp) ? null : fu.timestamp;
                    const plannedDate = fu.target_due_date || null;
                    
                    if (actualDate && plannedDate) {
                        // COMPLETED TASK (Both Timestamp and Target exist)
                        const parsedPlanned = parseSheetDate(plannedDate);
                        if (parsedPlanned && (isDateInRange(parsedPlanned) || isDateInRange(actualDate))) {
                            const status = new Date(actualDate).getTime() <= new Date(parsedPlanned).getTime() ? 'On Time' : 'Delayed';
                            items.push({
                                id: record.Id,
                                party_name: record.Name,
                                step_name: 'Follow-up (Completed Cycle)',
                                planned_date: parsedPlanned,
                                actual_date: actualDate,
                                status: status,
                                doer_name: doerName
                            });
                        }
                    } else {
                        // PENDING TASK (The "rest of rows" from Collection Follow Up)
                        const pDateRaw = fu.target_due_date || fu.next_followup || null;
                        const parsedPending = parseSheetDate(pDateRaw);
                        if (parsedPending && pDateRaw) {
                            const pDate = new Date(parsedPending);
                            if (pDate.getTime() <= rangeTo.getTime()) {
                                const isOverdue = pDate.getTime() < new Date().getTime();
                                items.push({
                                    id: record.Id,
                                    party_name: record.Name,
                                    step_name: 'Follow-up Row (Pending)',
                                    planned_date: parsedPending,
                                    actual_date: null,
                                    status: isOverdue ? 'Delayed' : 'Pending',
                                    doer_name: doerName
                                });
                            }
                        }
                    }
                });

                // 2. COUNT PENDING TASK from "Party Collection" (Only if ID not available in follow up sheet)
                if (followups.length === 0 && initialDueDate) {
                    const parsedPendingMilestone = parseSheetDate(initialDueDate);
                    if (parsedPendingMilestone) {
                        const pDate = new Date(parsedPendingMilestone);
                        // Include if planned on or before range end (Backlog inclusion)
                        if (pDate.getTime() <= rangeTo.getTime()) {
                            const isOverdue = pDate.getTime() < new Date().getTime();
                            items.push({
                                id: record.Id,
                                party_name: record.Name,
                                step_name: 'Initial Milestone (Pending)',
                                planned_date: parsedPendingMilestone,
                                actual_date: null,
                                status: isOverdue ? 'Delayed' : 'Pending',
                                doer_name: doerName
                            });
                        }
                    }
                }
            });

            const completed = items.filter(it => it.actual_date);
            const onTime = items.filter(it => it.status === 'On Time');

            return { total: items.length, completed: completed.length, onTime: onTime.length, items };
        };

        const processPayableData = (user: UserData, payableList: any[], doerName: string) => {
            const items: any[] = [];
            if (!doerName || user.username.trim().toLowerCase() !== doerName.trim().toLowerCase()) {
                return { total: 0, completed: 0, onTime: 0, items: [] };
            }

            const rangeTo = ctx.dateRange.to ? new Date(ctx.dateRange.to) : new Date();
            rangeTo.setHours(23, 59, 59, 999);

            payableList.forEach(record => {
                const followups = (record['Follow Up'] || []).sort((a: any, b: any) => {
                    const tA = (a.timestamp === 'Legacy' || !a.timestamp) ? 0 : new Date(a.timestamp).getTime();
                    const tB = (b.timestamp === 'Legacy' || !b.timestamp) ? 0 : new Date(b.timestamp).getTime();
                    return tB - tA;
                });
                const initialDueDate = record['1 Day Before Due Date'];

                followups.forEach((fu: any) => {
                    const actualDate = (fu.timestamp === 'Legacy' || !fu.timestamp) ? null : fu.timestamp;
                    const plannedDate = fu.target_due_date || null;
                    
                    if (actualDate && plannedDate) {
                        const parsedPlanned = parseSheetDate(plannedDate);
                        if (parsedPlanned && (isDateInRange(parsedPlanned) || isDateInRange(actualDate))) {
                            const status = new Date(actualDate).getTime() <= new Date(parsedPlanned).getTime() ? 'On Time' : 'Delayed';
                            items.push({
                                id: record.Id,
                                party_name: record.Name,
                                step_name: 'Payable Follow-up (Completed Cycle)',
                                planned_date: parsedPlanned,
                                actual_date: actualDate,
                                status: status,
                                doer_name: doerName
                            });
                        }
                    } else {
                        const pDateRaw = fu.target_due_date || fu.next_followup || null;
                        const parsedPending = parseSheetDate(pDateRaw);
                        if (parsedPending && pDateRaw) {
                            const pDate = new Date(parsedPending);
                            if (pDate.getTime() <= rangeTo.getTime()) {
                                const isOverdue = pDate.getTime() < new Date().getTime();
                                items.push({
                                    id: record.Id,
                                    party_name: record.Name,
                                    step_name: 'Follow-up Row (Pending)',
                                    planned_date: parsedPending,
                                    actual_date: null,
                                    status: isOverdue ? 'Delayed' : 'Pending',
                                    doer_name: doerName
                                });
                            }
                        }
                    }
                });

                if (followups.length === 0 && initialDueDate) {
                    const parsedPendingMilestone = parseSheetDate(initialDueDate);
                    if (parsedPendingMilestone) {
                        const pDate = new Date(parsedPendingMilestone);
                        if (pDate.getTime() <= rangeTo.getTime()) {
                            const isOverdue = pDate.getTime() < new Date().getTime();
                            items.push({
                                id: record.Id,
                                party_name: record.Name,
                                step_name: 'Initial Milestone (Pending)',
                                planned_date: parsedPendingMilestone,
                                actual_date: null,
                                status: isOverdue ? 'Delayed' : 'Pending',
                                doer_name: doerName
                            });
                        }
                    }
                }
            });

            const completed = items.filter(it => it.actual_date);
            const onTime = items.filter(it => it.status === 'On Time');

            return { total: items.length, completed: completed.length, onTime: onTime.length, items };
        };

        const scores: UserScore[] = filteredUsers.map(user => {
            const userDelegations = delegationsList.filter(d => {
                const isAssigned = (d.doer_name?.toLowerCase() === user.username.toLowerCase()) ||
                    (!d.doer_name && d.assigned_to?.toLowerCase() === user.username.toLowerCase());
                return isAssigned && isTaskInRange(d.due_date, d.updated_at, d.status);
            });

            const userChecklists = checklistsList.filter(c => {
                const isAssigned = (c.assignee?.toLowerCase() === user.username.toLowerCase()) ||
                    (c.doer_name?.toLowerCase() === user.username.toLowerCase());
                return isAssigned && isTaskInRange(c.due_date, c.updated_at, c.status);
            });

            const completedDelegations = userDelegations.filter(d => d.status.toLowerCase() === 'completed');
            const onTimeDelegations = userDelegations.filter(d => isOnTime(d.due_date, d.updated_at, d.status));

            const completedChecklists = userChecklists.filter(c => c.status.toLowerCase() === 'completed');
            const onTimeChecklists = userChecklists.filter(c => isOnTime(c.due_date, c.updated_at, c.status));

            const o2dStats = processFmsData(user, o2dList, o2dCfg, 8);
            const crmStats = processFmsData(user, crmList, crmCfg, 11);
            const complainStats = processFmsData(user, complList, complCfg, 11);
            const purchaseStats = processFmsData(user, purchList, purchCfg, 11);
            const factoryStats = processFmsData(user, factList, factCfg, 11);
            const jobWorkStats = processFmsData(user, jwList, jwCfg, 11);
            const rmDefectStats = processFmsData(user, rmdList, rmdCfg, 11);
            const exportFmsStats = processFmsData(user, exportList, exportCfg, 17);
            const salesExportEnquiryStats = processFmsData(user, salesEnquiryList, salesEnquiryCfg, 5);
            const collectionStats = processCollectionData(user, collList, collectDoer);
            const payableStats = processPayableData(user, payList, payDoer);

            const totalTasks = userDelegations.length + userChecklists.length +
                o2dStats.total + crmStats.total + complainStats.total +
                purchaseStats.total + factoryStats.total + jobWorkStats.total + rmDefectStats.total + exportFmsStats.total + salesExportEnquiryStats.total + collectionStats.total + payableStats.total;

            const completedTasks = completedDelegations.length + completedChecklists.length +
                o2dStats.completed + crmStats.completed + complainStats.completed +
                purchaseStats.completed + factoryStats.completed + jobWorkStats.completed + rmDefectStats.completed + exportFmsStats.completed + salesExportEnquiryStats.completed + collectionStats.completed + payableStats.completed;

            const onTimeTotal = onTimeDelegations.length + onTimeChecklists.length +
                o2dStats.onTime + crmStats.onTime + complainStats.onTime +
                purchaseStats.onTime + factoryStats.onTime + jobWorkStats.onTime + rmDefectStats.onTime + exportFmsStats.onTime + salesExportEnquiryStats.onTime + collectionStats.onTime + payableStats.onTime;

            // Trend calculation
            const periods = getChartPeriods(ctx.chartFilterType, ctx.dateRange);
            const trendData = periods.map(p => {
                const pDels = userDelegations.filter(d => isTaskInRange(d.due_date, d.updated_at, d.status, p.from, p.to));
                const pDelTotal = pDels.length;
                const pDelOnTime = pDels.filter(d => isOnTime(d.due_date, d.updated_at, d.status)).length;

                const pChecks = userChecklists.filter(c => isTaskInRange(c.due_date, c.updated_at, c.status, p.from, p.to));
                const pCheckTotal = pChecks.length;
                const pCheckOnTime = pChecks.filter(c => isOnTime(c.due_date, c.updated_at, c.status)).length;

                // FMS Trends
                const pO2D = o2dStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pCRM = crmStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pCompl = complainStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pPurch = purchaseStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pFact = factoryStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pJW = jobWorkStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pRMD = rmDefectStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pExport = exportFmsStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pSalesEnquiry = salesExportEnquiryStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pColl = collectionStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));
                const pPay = payableStats.items.filter(o => isTaskInRange(o.planned_date || '', o.actual_date || '', 'Completed', p.from, p.to));

                const pFmsTotal = pO2D.length + pCRM.length + pCompl.length + pPurch.length + pFact.length + pJW.length + pRMD.length + pExport.length + pSalesEnquiry.length + pColl.length + pPay.length;
                const pFmsOnTime = [pO2D, pCRM, pCompl, pPurch, pFact, pJW, pRMD, pExport, pSalesEnquiry, pColl, pPay].reduce((acc, list) => acc + list.filter(it => it.status === 'On Time').length, 0);

                const pTotal = pDelTotal + pCheckTotal + pFmsTotal;
                const pCompleted = (pDels.filter(d => d.status.toLowerCase() === 'completed').length +
                    pChecks.filter(c => c.status.toLowerCase() === 'completed').length +
                    pFmsTotal);
                const pOnTimeCount = pDelOnTime + pCheckOnTime + pFmsOnTime;

                const pScore = pTotal > 0 ? Math.round((pCompleted / pTotal) * 100) : 0;
                const pOnTimeRate = pCompleted > 0 ? Math.round((pOnTimeCount / pCompleted) * 100) : 0;

                return {
                    label: p.label,
                    score: pScore,
                    onTime: pOnTimeRate,
                    finalScore: pTotal > 0 ? Math.round(((pScore + pOnTimeRate) / 2)) : 0
                };
            });

            return {
                user,
                totalTasks,
                completedTasks,
                onTimeTasks: onTimeTotal,
                scorePercentage: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
                onTimePercentage: completedTasks > 0 ? Math.round((onTimeTotal / completedTasks) * 100) : 0,
                finalScorePercentage: totalTasks > 0 ? Math.round(((totalTasks > 0 ? (completedTasks / totalTasks) : 0) + (completedTasks > 0 ? (onTimeTotal / completedTasks) : 0)) / 2 * 100) : 0,
                delegationStats: {
                    total: userDelegations.length,
                    completed: completedDelegations.length,
                    onTime: onTimeDelegations.length,
                    items: userDelegations
                },
                checklistStats: {
                    total: userChecklists.length,
                    completed: completedChecklists.length,
                    onTime: onTimeChecklists.length,
                    items: userChecklists
                },
                o2dStats,
                crmStats,
                complainStats,
                purchaseStats,
                factoryStats,
                jobWorkStats,
                rmDefectStats,
                exportFmsStats,
                salesExportEnquiryStats,
                collectionStats,
                payableStats,
                trendData
            };
        });

        scores.sort((a, b) => b.scorePercentage - a.scorePercentage);

  scores.sort((a, b) => b.scorePercentage - a.scorePercentage);
  return scores;
}
