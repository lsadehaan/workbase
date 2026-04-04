import { NextResponse } from "next/server";
import { z } from "zod";
import { Priority } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

const bulkUpdateSchema = z.object({
  taskIds: z.array(z.string().min(1)).min(1).max(100),
  statusId: z.string().min(1).optional(),
  priority: z.nativeEnum(Priority).optional(),
  assigneeId: z.string().nullish(),
  labelIds: z.array(z.string()).optional(),
});

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bulkUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { taskIds, statusId, priority, assigneeId, labelIds } = parsed.data;

  // Verify all tasks belong to the same project and user has write access
  const tasks = await prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, projectId: true, project: { select: { workspaceId: true } } },
  });

  if (tasks.length !== taskIds.length) {
    return NextResponse.json({ error: "Some tasks not found" }, { status: 404 });
  }

  const workspaceIds = new Set(tasks.map((t) => t.project.workspaceId));
  if (workspaceIds.size !== 1) {
    return NextResponse.json(
      { error: "All tasks must belong to the same workspace" },
      { status: 400 },
    );
  }

  const workspaceId = [...workspaceIds][0];
  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Validate statusId if provided
  if (statusId) {
    const projectId = tasks[0].projectId;
    const status = await prisma.status.findUnique({
      where: { id: statusId },
      select: { projectId: true },
    });
    if (!status || status.projectId !== projectId) {
      return NextResponse.json(
        { error: "Invalid status for this project" },
        { status: 400 },
      );
    }
  }

  // Build update data
  const updateData: Record<string, unknown> = {};
  if (statusId !== undefined) updateData.statusId = statusId;
  if (priority !== undefined) updateData.priority = priority;
  if (assigneeId !== undefined) updateData.assigneeId = assigneeId;

  // Apply updates
  await prisma.task.updateMany({
    where: { id: { in: taskIds } },
    data: updateData,
  });

  // Handle label changes if provided
  if (labelIds !== undefined) {
    for (const taskId of taskIds) {
      await prisma.taskLabel.deleteMany({ where: { taskId } });
      if (labelIds.length > 0) {
        await prisma.taskLabel.createMany({
          data: labelIds.map((labelId) => ({ taskId, labelId })),
        });
      }
    }
  }

  return NextResponse.json({ updated: taskIds.length });
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = z.object({ taskIds: z.array(z.string().min(1)).min(1).max(100) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { taskIds } = parsed.data;

  const tasks = await prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, project: { select: { workspaceId: true } } },
  });

  if (tasks.length === 0) {
    return NextResponse.json({ error: "No tasks found" }, { status: 404 });
  }

  const workspaceIds = new Set(tasks.map((t) => t.project.workspaceId));
  if (workspaceIds.size !== 1) {
    return NextResponse.json(
      { error: "All tasks must belong to the same workspace" },
      { status: 400 },
    );
  }

  const workspaceId = [...workspaceIds][0];
  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.task.deleteMany({ where: { id: { in: taskIds } } });

  return new NextResponse(null, { status: 204 });
}
