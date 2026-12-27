import type { SessionUser } from '../auth';

export async function queryAttendanceSnapshot(_user: SessionUser) {
  const today = new Date().toISOString().slice(0, 10);
  return { date: today, note: 'Use query_attendance with user context from ERP UI filters for punches.' };
}

export async function queryAttendance(_user: SessionUser, opts: { userId?: string }) {
  if (!opts.userId?.trim()) {
    return {
      route: '/attendance',
      error: 'Provide userId to match /attendance API, or ask for company-wide PC/task views instead.',
    };
  }
  return { route: '/attendance', userId: opts.userId, note: 'Attendance punch list requires ERP session userId.' };
}