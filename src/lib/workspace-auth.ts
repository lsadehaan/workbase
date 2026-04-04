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

export function isAdmin(role: WorkspaceRole): boolean {
  return ADMIN_ROLES.includes(role);
}
