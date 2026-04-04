import { WorkspaceRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateMemberRoleSchema } from "@/lib/validations/workspace";
import {
  getAuthenticatedUser,
  getWorkspaceMembership,
  isAdmin,
} from "@/lib/workspace-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; userId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workspaceId, userId: targetUserId } = await params;

  // Cannot change own role
  if (user.id === targetUserId) {
    return NextResponse.json(
      { error: "Cannot change your own role" },
      { status: 400 },
    );
  }

  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !isAdmin(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const targetMembership = await getWorkspaceMembership(
    workspaceId,
    targetUserId,
  );
  if (!targetMembership) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Cannot change Owner's role
  if (targetMembership.role === WorkspaceRole.OWNER) {
    return NextResponse.json(
      { error: "Cannot change Owner's role" },
      { status: 400 },
    );
  }

  // Admins cannot modify other Admins — only Owners can
  if (
    membership.role === WorkspaceRole.ADMIN &&
    targetMembership.role === WorkspaceRole.ADMIN
  ) {
    return NextResponse.json(
      { error: "Only Owners can manage Admins" },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateMemberRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = await prisma.workspaceMember.update({
    where: {
      userId_workspaceId: { userId: targetUserId, workspaceId },
    },
    data: { role: parsed.data.role },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({
    userId: updated.user.id,
    name: updated.user.name,
    email: updated.user.email,
    role: updated.role,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; userId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workspaceId, userId: targetUserId } = await params;

  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !isAdmin(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const targetMembership = await getWorkspaceMembership(
    workspaceId,
    targetUserId,
  );
  if (!targetMembership) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Cannot remove Owner
  if (targetMembership.role === WorkspaceRole.OWNER) {
    return NextResponse.json(
      { error: "Cannot remove workspace Owner" },
      { status: 400 },
    );
  }

  // Admins cannot remove other Admins — only Owners can
  if (
    membership.role === WorkspaceRole.ADMIN &&
    targetMembership.role === WorkspaceRole.ADMIN
  ) {
    return NextResponse.json(
      { error: "Only Owners can remove Admins" },
      { status: 403 },
    );
  }

  await prisma.workspaceMember.delete({
    where: {
      userId_workspaceId: { userId: targetUserId, workspaceId },
    },
  });

  return new NextResponse(null, { status: 204 });
}
