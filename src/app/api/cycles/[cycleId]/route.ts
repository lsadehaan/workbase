import { NextResponse } from "next/server";
import { z } from "zod";
import { CycleStatus } from "@prisma/client";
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

export async function GET(
  _request: Request,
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

  const cycle = await prisma.cycle.findUnique({
    where: { id: cycleId },
    include: {
      tasks: {
        include: {
          status: { select: { id: true, name: true, color: true } },
          assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
          labels: { include: { label: { select: { id: true, name: true, color: true } } } },
          _count: { select: { subtasks: true, comments: true } },
        },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!cycle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Build status breakdown
  const statusBreakdown: Record<string, number> = {};
  for (const task of cycle.tasks) {
    statusBreakdown[task.status.name] = (statusBreakdown[task.status.name] ?? 0) + 1;
  }

  const now = new Date();
  const daysRemaining = cycle.endDate > now
    ? Math.ceil((cycle.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  return NextResponse.json({
    id: cycle.id,
    name: cycle.name,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    status: cycle.status,
    daysRemaining,
    statusBreakdown,
    tasks: cycle.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      position: t.position,
      dueDate: t.dueDate,
      status: t.status,
      assignee: t.assignee,
      labels: t.labels.map((tl) => tl.label),
      subtaskCount: t._count.subtasks,
      commentCount: t._count.comments,
      createdAt: t.createdAt,
    })),
    createdAt: cycle.createdAt,
  });
}

const updateCycleSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  status: z.nativeEnum(CycleStatus).optional(),
});

export async function PATCH(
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

  const parsed = updateCycleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // If setting to ACTIVE, check no other active cycle
  if (parsed.data.status === CycleStatus.ACTIVE) {
    const activeCount = await prisma.cycle.count({
      where: {
        projectId: auth.cycle.projectId,
        status: CycleStatus.ACTIVE,
        id: { not: cycleId },
      },
    });
    if (activeCount > 0) {
      return NextResponse.json(
        { error: "Only one active cycle allowed per project" },
        { status: 400 },
      );
    }
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.startDate !== undefined) updateData.startDate = new Date(parsed.data.startDate);
  if (parsed.data.endDate !== undefined) updateData.endDate = new Date(parsed.data.endDate);
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;

  const updated = await prisma.cycle.update({
    where: { id: cycleId },
    data: updateData,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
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

  // Unassign tasks from cycle before deleting
  await prisma.task.updateMany({
    where: { cycleId },
    data: { cycleId: null },
  });

  await prisma.cycle.delete({ where: { id: cycleId } });

  return new NextResponse(null, { status: 204 });
}
