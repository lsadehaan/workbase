import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getCycleAuth(cycleId: string, userId: string) {
  const cycle = await prisma.cycle.findUnique({
    where: { id: cycleId },
    include: {
      project: { select: { id: true, workspaceId: true } },
    },
  });
  if (!cycle) return null;

  const membership = await getWorkspaceMembership(cycle.project.workspaceId, userId);
  if (!membership) return null;

  return { cycle, membership };
}

const addTaskSchema = z.object({
  taskId: z.string().min(1),
});

const addBulkSchema = z.object({
  taskIds: z.array(z.string().min(1)).min(1).max(100),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ cycleId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { cycleId } = await params;
  const auth = await getCycleAuth(cycleId, user.id);
  if (!auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(auth.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Support both single and bulk add
  const bulkParsed = addBulkSchema.safeParse(body);
  if (bulkParsed.success) {
    // Verify all tasks belong to same project
    const tasks = await prisma.task.findMany({
      where: { id: { in: bulkParsed.data.taskIds }, projectId: auth.cycle.projectId },
      select: { id: true },
    });

    if (tasks.length !== bulkParsed.data.taskIds.length) {
      return NextResponse.json(
        { error: "Some tasks not found in this project" },
        { status: 400 },
      );
    }

    await prisma.task.updateMany({
      where: { id: { in: bulkParsed.data.taskIds } },
      data: { cycleId },
    });

    return NextResponse.json({ added: tasks.length });
  }

  const parsed = addTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Verify task belongs to same project
  const task = await prisma.task.findUnique({
    where: { id: parsed.data.taskId },
    select: { id: true, projectId: true },
  });

  if (!task || task.projectId !== auth.cycle.projectId) {
    return NextResponse.json(
      { error: "Task not found in this project" },
      { status: 400 },
    );
  }

  await prisma.task.update({
    where: { id: parsed.data.taskId },
    data: { cycleId },
  });

  return NextResponse.json({ added: 1 });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ cycleId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { cycleId } = await params;
  const auth = await getCycleAuth(cycleId, user.id);
  if (!auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(auth.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = addTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  await prisma.task.updateMany({
    where: { id: parsed.data.taskId, cycleId },
    data: { cycleId: null },
  });

  return NextResponse.json({ removed: 1 });
}
