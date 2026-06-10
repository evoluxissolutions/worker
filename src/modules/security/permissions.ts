import { UserRole } from '@prisma/client';

const roleRank: Record<UserRole, number> = {
  AGENT: 1,
  SUPERVISOR: 2,
  ADMIN: 3
};

export function canManageWhatsAppInstances(role: UserRole) {
  return role === UserRole.ADMIN;
}

export function canViewSensitiveSettings(role: UserRole) {
  return role === UserRole.ADMIN || role === UserRole.SUPERVISOR;
}

export function requireRole(role: UserRole, minimum: UserRole) {
  if (roleRank[role] < roleRank[minimum]) {
    throw new Error('Insufficient permissions');
  }
}
