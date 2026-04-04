import { WorkspaceRole } from "@prisma/client";
import { auth } from "./auth";
import { prisma } from "./db";

export async function getAuthenticatedUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user;
}

export async function getWorkspaceMembership(
  workspaceId: string,
  userId: string,
) {
  return prisma.workspaceMember.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
}

const ADMIN_ROLES: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const WRITE_ROLES: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
  WorkspaceRole.MEMBER,
];

export function isAdmin(role: WorkspaceRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function canWrite(role: WorkspaceRole): boolean {
  return WRITE_ROLES.includes(role);
}
