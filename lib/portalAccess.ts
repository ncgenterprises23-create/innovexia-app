export function normalizeRoleName(role?: string | null): string {
  return String(role || '').trim();
}

export function isOutsourceUser(role?: string | null): boolean {
  return normalizeRoleName(role).toLowerCase() === 'outsource';
}

export function isClientUser(role?: string | null): boolean {
  return normalizeRoleName(role).toLowerCase() === 'client';
}

/** Users who must not use the main ERP shell (sidebar/dashboard). */
export function isPortalOnlyUser(role?: string | null): boolean {
  return isClientUser(role) || isOutsourceUser(role);
}

export function postLoginPath(role?: string | null): string {
  if (isClientUser(role)) return '/website';
  if (isOutsourceUser(role)) return '/outsource';
  return '/dashboard';
}