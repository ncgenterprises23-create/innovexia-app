'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useToast } from '@/components/ToastProvider';
import { useLoader } from '@/components/LoaderProvider';
import { formatDateToString, parseDateString } from '@/lib/dateUtils';
import { getImsRowField, ImsEditPartyFormFields } from '@/components/ImsEditPartyFormFields';
import { IMS_TABLE_SURFACE, IMS_TD, IMS_TH } from '@/components/imsTableTheme';
import { useInfiniteScrollList } from '@/lib/hooks/useInfiniteScrollList';
import {
  buildImsInventoryColumns,
  imsColumnWrapClass,
  renderImsInventoryCell,
} from '@/lib/ims/inventoryTableUi';

type TabType = 'Finish Goods' | 'Live Stock' | 'Ready To Order' | 'Confirmed Order';

type SortConfig = {
    key: string;
    direction: 'asc' | 'desc';
} | null;

export default function IMSFGPage() {
    const TABS = [
        { name: 'Finish Goods' as const, icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg> },
        { name: 'Live Stock' as const, icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg> },
        { name: 'Ready To Order' as const, icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg> },
        { name: 'Confirmed Order' as const, icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> }
    ];

    const [activeTab, setActiveTab] = useState<TabType>('Finish Goods');
    const [data, setData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [editFormState, setEditFormState] = useState<any>({});
    const [itemToConfirm, setItemToConfirm] = useState<any>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (editingItem) {
            setEditFormState({
                party_name: getImsRowField(editingItem, 'party_name'),
                party_address: getImsRowField(editingItem, 'party_address'),
                gstin_uin: getImsRowField(editingItem, 'gstin_uin'),
                hsn_code_sac_code: getImsRowField(editingItem, 'hsn_code_sac_code'),
                average_daily_consumption: getImsRowField(editingItem, 'average_daily_consumption'),
                lead_time_from_indent_to_receipt: getImsRowField(editingItem, 'lead_time_from_indent_to_receipt'),
                safety_factor: getImsRowField(editingItem, 'safety_factor'),
                moq: getImsRowField(editingItem, 'moq'),
                max_level: getImsRowField(editingItem, 'max_level'),
            });
        }
    }, [editingItem]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setEditFormState((prev: any) => {
            const newState = { ...prev, [name]: value };

            // Auto-calculate Max Level: avgConsumption * leadTime * safetyFactor
            if (['average_daily_consumption', 'lead_time_from_indent_to_receipt', 'safety_factor'].includes(name)) {
                const consumption = parseFloat(newState.average_daily_consumption) || 0;
                const leadTime = parseFloat(newState.lead_time_from_indent_to_receipt) || 0;
                const safety = parseFloat(newState.safety_factor) || 0;

                newState.max_level = (consumption * leadTime * safety).toFixed(2);
            }

            return newState;
        });
    };

    const toast = useToast();
    const loader = useLoader();

    useEffect(() => {
        fetchData();
        setSortConfig(null);
    }, [activeTab]);

    const fetchData = async () => {
        try {
            setIsLoading(true);
            const res = await fetch(`/api/ims-fg?sheetName=${encodeURIComponent(activeTab)}`);
            if (res.ok) {
                const result = await res.json();
                setData(result);
            } else {
                toast.error(`Failed to fetch ${activeTab} data`);
            }
        } catch (error) {
            toast.error('Error loading data');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSort = (key: string) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const handleConfirmOrder = (item: any) => {
        setItemToConfirm(item);
        setIsConfirmModalOpen(true);
    };

    const handleConfirmedAction = async () => {
        if (!itemToConfirm) return;

        try {
            setIsConfirmModalOpen(false);
            loader.showLoader();
            // Map item_code to sku_code if needed
            const submitData = {
                ...itemToConfirm,
                sku_code: itemToConfirm.item_code || itemToConfirm.sku_code || '-'
            };

            const res = await fetch('/api/ims-fg/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(submitData)
            });

            if (res.ok) {
                toast.success('Order confirmed successfully');
                fetchData();
            } else {
                toast.error('Failed to confirm order');
            }
        } catch (error) {
            toast.error('Error confirming order');
        } finally {
            loader.hideLoader();
            setItemToConfirm(null);
        }
    };

    const handleExportCSV = () => {
        // Define headers for the CSV
        const headers = [
            'Item Name', 'Item Code', 'Party Name', 'Party Address',
            'GSTIN', 'HSN Code', 'Avg Daily Consumption', 'Lead Time',
            'Safety Factor', 'MOQ', 'Max Level', 'Live Stock',
            'Material In Transit'
        ];
        if (activeTab === 'Confirmed Order') headers.unshift('Timestamp');

        const csvRows = [headers.join(',')];

        filteredData.forEach(item => {
            const gv = (key: string) => {
                const val = item[key] || item[key.toLowerCase().replace(/ /g, '_')] || item[key.replace(/ /g, '')] || '-';
                // Escape commas and quotes for CSV
                const escaped = String(val).replace(/"/g, '""');
                return `"${escaped}"`;
            };

            const row = [
                gv('item_name'),
                gv('item_code') !== '"-"' ? gv('item_code') : gv('sku_code'),
                gv('party_name'),
                gv('party_address'),
                gv('gstin_uin'),
                gv('hsn_code_sac_code'),
                gv('average_daily_consumption'),
                gv('lead_time_from_indent_to_receipt'),
                gv('safety_factor'),
                gv('moq'),
                gv('max_level'),
                gv('live_stock'),
                gv('material_in_transit')
            ];

            if (activeTab === 'Confirmed Order') {
                const date = parseDateString(item.timestamp);
                const formattedDate = date ? formatDateToString(date) : (item.timestamp || '-');
                row.unshift(`"${formattedDate}"`);
            }

            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `IMS_FG_${activeTab.replace(/ /g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const sortedData = useMemo(() => {
        let sortableData = [...data];
        if (sortConfig !== null) {
            sortableData.sort((a, b) => {
                const getVal = (obj: any, key: string) => {
                    return obj[key] || obj[key.toLowerCase().replace(/ /g, '_')] || obj[key.replace(/ /g, '')] || '';
                };

                const aValue = getVal(a, sortConfig.key);
                const bValue = getVal(b, sortConfig.key);

                if (typeof aValue === 'number' && typeof bValue === 'number') {
                    return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue;
                }

                const aStr = String(aValue).toLowerCase();
                const bStr = String(bValue).toLowerCase();

                if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return sortableData;
    }, [data, sortConfig]);

    const filteredData = useMemo(() => {
        if (!searchQuery) return sortedData;
        const lowercaseQuery = searchQuery.toLowerCase();
        return sortedData.filter(item =>
            Object.values(item).some(val =>
                String(val).toLowerCase().includes(lowercaseQuery)
            )
        );
    }, [sortedData, searchQuery]);

    const listResetKey = `${activeTab}|${searchQuery}|${sortConfig?.key ?? ''}|${sortConfig?.direction ?? ''}`;
    const { visibleItems, scrollRootRef, sentinelRef, hasMore } = useInfiniteScrollList(
        filteredData,
        listResetKey
    );

    const columns = useMemo(() => buildImsInventoryColumns('Finish Goods', activeTab), [activeTab]);

    const tableCellHandlers = useMemo(
        () => ({
            masterTab: 'Finish Goods' as const,
            activeTab,
            onEditParty: (item: Record<string, unknown>) => {
                setEditingItem(item);
                setIsEditModalOpen(true);
            },
            onConfirmOrder: (item: Record<string, unknown>) => handleConfirmOrder(item),
        }),
        [activeTab]
    );

    return (
        <LayoutWrapper>
            <div className="p-3 space-y-3">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                        <h1 className="text-2xl font-black text-[var(--theme-primary)] tracking-tight">
                            Inventory Management System
                        </h1>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                            Finished Goods Management & Tracking
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search inventory..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10 pr-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm focus:ring-2 focus:ring-[var(--theme-primary)] outline-none w-64 transition-all"
                            />
                            <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                        </div>
                        <button
                            onClick={handleExportCSV}
                            className="p-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                            title="Export CSV"
                        >
                            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                        </button>
                        <button
                            onClick={fetchData}
                            className="p-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                            title="Refresh Data"
                        >
                            <svg className={`w-5 h-5 text-gray-500 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357-2H15" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Tabs Section */}
                <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800/50 rounded-[14px] w-fit overflow-x-auto">
                    {TABS.map((tab) => {
                        const isActive = activeTab === tab.name;
                        return (
                            <button
                                key={tab.name}
                                onClick={() => setActiveTab(tab.name)}
                                className={`px-4 py-2 rounded-[10px] text-[11px] font-black whitespace-nowrap transition-all duration-300 relative flex items-center gap-2 z-10 ${isActive
                                    ? 'text-[var(--theme-primary)]'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                    }`}
                            >
                                <span className={`${isActive ? 'text-[var(--theme-primary)]' : 'text-gray-400'} transition-colors duration-300`}>
                                    {tab.icon}
                                </span>
                                <span>{tab.name}</span>
                                {isActive && (
                                    <motion.div
                                        layoutId="activeTabIMSFG"
                                        className="absolute inset-0 bg-white dark:bg-gray-700 rounded-[10px] -z-10 shadow-sm"
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Data Table */}
                <div className={`${IMS_TABLE_SURFACE} rounded-3xl overflow-hidden relative min-h-[300px]`}>
                    <AnimatePresence mode="wait">
                        {isLoading ? (
                            <motion.div
                                key="loader"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm z-50"
                            >
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-12 h-12 border-4 border-[var(--theme-primary)]/20 border-t-[var(--theme-primary)] rounded-full animate-spin" />
                                    <p className="text-sm font-bold text-gray-500 animate-pulse uppercase tracking-widest">Loading {activeTab}...</p>
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key={activeTab}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.3 }}
                                className="flex flex-col h-full"
                            >
                                <div
                                    ref={scrollRootRef}
                                    className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-220px)] flex-1"
                                >
                                    <table className="w-full text-left border-collapse">
                                        <thead className="sticky top-0 z-10 whitespace-nowrap">
                                            <tr className="bg-[var(--theme-primary)] border-b border-gray-200 dark:border-gray-600">
                                                {columns.map((col) => {
                                                    const isSorted = sortConfig?.key === col.key;
                                                    return (
                                                        <th
                                                            key={col.key}
                                                            onClick={() => col.sortable !== false && handleSort(col.key)}
                                                            className={IMS_TH}
                                                        >
                                                            <div className="flex items-center gap-1">
                                                                {col.label}
                                                                <div className="flex flex-col opacity-40">
                                                                    <svg className={`w-2 h-2 ${isSorted && sortConfig.direction === 'asc' ? 'opacity-100' : ''}`} fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" /></svg>
                                                                    <svg className={`w-2 h-2 ${isSorted && sortConfig.direction === 'desc' ? 'opacity-100' : ''}`} fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                                                </div>
                                                            </div>
                                                        </th>
                                                    );
                                                })}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700 whitespace-nowrap">
                                            {visibleItems.length === 0 ? (
                                                <tr>
                                                    <td colSpan={columns.length} className="px-4 py-12 text-center">
                                                        <p className="text-sm font-bold text-slate-500">No data found in {activeTab}</p>
                                                    </td>
                                                </tr>
                                            ) : (
                                                visibleItems.map((item, idx) => (
                                                    <motion.tr
                                                        key={String(item.id ?? item.item_code ?? item.sku_code ?? idx)}
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        className="transition-colors hover:bg-[var(--theme-primary)]/5"
                                                    >
                                                        {columns.map((col) => (
                                                            <td key={col.key} className={`${IMS_TD} ${imsColumnWrapClass(col.key)}`}>
                                                                {renderImsInventoryCell(item, col.key, tableCellHandlers)}
                                                            </td>
                                                        ))}
                                                    </motion.tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                    {hasMore && <div ref={sentinelRef} className="h-8 shrink-0" aria-hidden />}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Edit Modal */}
            <AnimatePresence>
                {isEditModalOpen && editingItem && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsEditModalOpen(false)}
                            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-white dark:bg-gray-800 rounded-[32px] w-full max-w-2xl overflow-hidden shadow-2xl relative z-10 border border-gray-100 dark:border-gray-700"
                        >
                            <div className="bg-gradient-to-r from-[var(--theme-primary)] to-[var(--theme-secondary)] p-6 sticky top-0 z-10">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h2 className="text-2xl font-bold text-gray-900">Edit Party Details</h2>
                                        <p className="text-xs font-bold text-gray-900/60 uppercase tracking-widest mt-0.5">
                                            ID: {editingItem.id} | {editingItem.item_name}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setIsEditModalOpen(false)}
                                        className="p-2 hover:bg-white/20 rounded-lg transition"
                                    >
                                        <svg className="w-6 h-6 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                </div>
                            </div>

                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    const formData = new FormData(e.currentTarget);
                                    const data = Object.fromEntries(formData.entries());

                                    try {
                                        setIsSubmitting(true);
                                        loader.showLoader();
                                        const res = await fetch('/api/ims-fg/submit', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                ...editingItem,
                                                ...editFormState,
                                                submitted_at: new Date().toISOString()
                                            })
                                        });

                                        if (res.ok) {
                                            toast.success('Party details submitted successfully');
                                            setIsEditModalOpen(false);
                                        } else {
                                            toast.error('Failed to submit details');
                                        }
                                    } catch (error) {
                                        toast.error('Error submitting data');
                                    } finally {
                                        setIsSubmitting(false);
                                        loader.hideLoader();
                                    }
                                }}
                                className="p-6 space-y-5 max-h-[68vh] overflow-y-auto custom-scrollbar"
                            >
                                <ImsEditPartyFormFields
                                    editingItem={editingItem}
                                    editFormState={editFormState}
                                    onInputChange={handleInputChange}
                                />

                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="flex-1 px-6 py-2.5 bg-[var(--theme-primary)] hover:bg-[var(--theme-secondary)] text-gray-900 font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <div className="w-4 h-4 border-2 border-gray-900/20 border-t-gray-900 rounded-full animate-spin" />
                                                Submitting...
                                            </>
                                        ) : (
                                            'Submit Changes'
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsEditModalOpen(false)}
                                        className="px-6 py-2.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-semibold rounded-xl transition"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
            {/* Confirmation Modal */}
            <AnimatePresence>
                {isConfirmModalOpen && itemToConfirm && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsConfirmModalOpen(false)}
                            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl relative z-10 border border-gray-100 dark:border-gray-700"
                        >
                            <div className="p-6">
                                <div className="flex items-start gap-4 mb-6">
                                    <div className="w-12 h-12 rounded-xl bg-[var(--theme-primary)]/10 flex items-center justify-center flex-shrink-0">
                                        <svg className="w-6 h-6 text-[var(--theme-primary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900 dark:text-white">Confirm Order</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                                            Are you sure you want to confirm the order for <span className="text-gray-900 dark:text-white font-black">{itemToConfirm.item_name}</span>?
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setIsConfirmModalOpen(false)}
                                        className="flex-1 px-6 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 font-semibold transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleConfirmedAction}
                                        className="flex-1 px-6 py-2.5 bg-gradient-to-r from-[var(--theme-primary)] to-[var(--theme-secondary)] hover:opacity-90 text-white rounded-xl font-semibold transition-all shadow-md shadow-[var(--theme-primary)]/20"
                                    >
                                        Confirm
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </LayoutWrapper>
    );
}
