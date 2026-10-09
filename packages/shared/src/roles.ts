export const ROLES = ['CUSTOMER', 'STAFF', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

/** Roles that may operate the kitchen and order dashboards. */
export const STAFF_ROLES: readonly Role[] = ['STAFF', 'ADMIN'];

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === 'STAFF' || role === 'ADMIN';
}

export function isAdminRole(role: Role | null | undefined): boolean {
  return role === 'ADMIN';
}

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: 'Customer',
  STAFF: 'Staff',
  ADMIN: 'Administrator',
};
