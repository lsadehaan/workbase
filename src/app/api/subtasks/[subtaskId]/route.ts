import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateSubtaskSchema } from "@/lib/validations/task";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getSubtaskWithAuth(subtaskId: string, userId: string) {
  const subtask = await prisma.subtask.findUnique({
    where: { id: subtaskId },
    include: {
      task: {
        include: { project: { select: { workspaceId: true } } },
      },
    },
  });
  if (!subtask) return null;

  const membership = await getWorkspaceMembership(
    subtask.task.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { subtask, membership };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ subtaskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { subtaskId } = await params;
  const result = await getSubtaskWithAuth(subtaskId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateSubtaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = await prisma.subtask.update({
    where: { id: subtaskId },
    data: parsed.data,
  });

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    completed: updated.completed,
    position: updated.position,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ subtaskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { subtaskId } = await params;
  const result = await getSubtaskWithAuth(subtaskId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.subtask.delete({ where: { id: subtaskId } });

  return new NextResponse(null, { status: 204 });
}
