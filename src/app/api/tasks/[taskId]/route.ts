import { NextResponse } from "next/server";
import { ActivityAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { updateTaskSchema } from "@/lib/validations/task";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getTaskWithAuth(taskId: string, userId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: { select: { workspaceId: true } },
      status: { select: { id: true, name: true, color: true } },
      assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
      labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      subtasks: { orderBy: { position: "asc" } },
      activities: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });
  if (!task) return null;

  const membership = await getWorkspaceMembership(
    task.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { task, membership };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;
  const result = await getTaskWithAuth(taskId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { task } = result;
  return NextResponse.json({
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    position: task.position,
    dueDate: task.dueDate,
    cycleId: task.cycleId,
    status: task.status,
    assignee: task.assignee,
    labels: task.labels.map((tl) => tl.label),
    subtasks: task.subtasks.map((s) => ({
      id: s.id,
      title: s.title,
      completed: s.completed,
      position: s.position,
    })),
    activities: task.activities.map((a) => ({
      id: a.id,
      action: a.action,
      metadata: a.metadata,
      user: a.user,
      createdAt: a.createdAt,
    })),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;
  const result = await getTaskWithAuth(taskId, user.id);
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

  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { task } = result;
  const changes = parsed.data;

  // Validate statusId belongs to the same project
  if (changes.statusId) {
    const status = await prisma.status.findUnique({
      where: { id: changes.statusId },
      select: { projectId: true },
    });
    if (!status || status.projectId !== task.projectId) {
      return NextResponse.json(
        { error: "Invalid status for this project" },
        { status: 400 },
      );
    }
  }

  // Validate assigneeId is a workspace member
  if (changes.assigneeId) {
    const member = await getWorkspaceMembership(
      task.project.workspaceId,
      changes.assigneeId,
    );
    if (!member) {
      return NextResponse.json(
        { error: "Assignee is not a workspace member" },
        { status: 400 },
      );
    }
  }

  // Build update data
  const updateData: Record<string, unknown> = {};
  if (changes.title !== undefined) updateData.title = changes.title;
  if (changes.statusId !== undefined) updateData.statusId = changes.statusId;
  if (changes.priority !== undefined) updateData.priority = changes.priority;
  if (changes.assigneeId !== undefined) updateData.assigneeId = changes.assigneeId;
  if (changes.cycleId !== undefined) updateData.cycleId = changes.cycleId;
  if (changes.dueDate !== undefined) updateData.dueDate = changes.dueDate ? new Date(changes.dueDate) : null;
  if (changes.description !== undefined) updateData.description = changes.description;
  if (changes.position !== undefined) updateData.position = changes.position;

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: updateData,
    include: {
      status: { select: { id: true, name: true, color: true } },
      assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });

  // Log activity for tracked changes
  const activityPromises: Promise<unknown>[] = [];

  if (changes.statusId && changes.statusId !== task.status.id) {
    activityPromises.push(
      prisma.activity.create({
        data: {
          projectId: task.projectId,
          taskId,
          userId: user.id,
          action: ActivityAction.STATUS_CHANGED,
          metadata: { from: task.status.name, to: updated.status.name },
        },
      }),
    );
  }

  if (changes.assigneeId !== undefined && changes.assigneeId !== task.assignee?.id) {
    activityPromises.push(
      prisma.activity.create({
        data: {
          projectId: task.projectId,
          taskId,
          userId: user.id,
          action: ActivityAction.ASSIGNED,
          metadata: {
            from: task.assignee?.name ?? null,
            to: updated.assignee?.name ?? null,
          },
        },
      }),
    );
  }

  if (
    (changes.title || changes.priority || changes.dueDate !== undefined) &&
    !changes.statusId &&
    changes.assigneeId === undefined
  ) {
    activityPromises.push(
      prisma.activity.create({
        data: {
          projectId: task.projectId,
          taskId,
          userId: user.id,
          action: ActivityAction.UPDATED,
        },
      }),
    );
  }

  if (activityPromises.length > 0) {
    await Promise.all(activityPromises);
  }

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    priority: updated.priority,
    position: updated.position,
    dueDate: updated.dueDate,
    status: updated.status,
    assignee: updated.assignee,
    updatedAt: updated.updatedAt,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;
  const result = await getTaskWithAuth(taskId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.task.delete({ where: { id: taskId } });

  return new NextResponse(null, { status: 204 });
}
