import { NextResponse } from "next/server";
import { z } from "zod";
import { CycleStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

const createCycleSchema = z.object({
  name: z.string().trim().min(1).max(100),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

async function getProjectAuth(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, workspaceId: true },
  });
  if (!project) return null;

  const membership = await getWorkspaceMembership(project.workspaceId, userId);
  if (!membership) return null;

  return { project, membership };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const auth = await getProjectAuth(projectId, user.id);
  if (!auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cycles = await prisma.cycle.findMany({
    where: { projectId },
    include: {
      _count: { select: { tasks: true } },
      tasks: {
        select: {
          id: true,
          status: { select: { name: true } },
        },
      },
    },
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
  });

  // Auto-transition cycles based on dates
  const now = new Date();
  const updates: Promise<unknown>[] = [];

  for (const cycle of cycles) {
    if (cycle.status === CycleStatus.UPCOMING && cycle.startDate <= now && cycle.endDate > now) {
      // Check no other active cycle exists
      const hasActive = cycles.some(
        (c) => c.id !== cycle.id && c.status === CycleStatus.ACTIVE,
      );
      if (!hasActive) {
        updates.push(
          prisma.cycle.update({
            where: { id: cycle.id },
            data: { status: CycleStatus.ACTIVE },
          }),
        );
        cycle.status = CycleStatus.ACTIVE;
      }
    }
    if (
      (cycle.status === CycleStatus.ACTIVE || cycle.status === CycleStatus.UPCOMING) &&
      cycle.endDate <= now
    ) {
      updates.push(
        prisma.cycle.update({
          where: { id: cycle.id },
          data: { status: CycleStatus.COMPLETED },
        }),
      );
      cycle.status = CycleStatus.COMPLETED;
    }
  }

  if (updates.length > 0) await Promise.all(updates);

  return NextResponse.json(
    cycles.map((c) => {
      const completed = c.tasks.filter((t) => t.status.name === "Done").length;
      return {
        id: c.id,
        name: c.name,
        startDate: c.startDate,
        endDate: c.endDate,
        status: c.status,
        taskCount: c._count.tasks,
        completedCount: completed,
        createdAt: c.createdAt,
      };
    }),
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const auth = await getProjectAuth(projectId, user.id);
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

  const parsed = createCycleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const startDate = new Date(parsed.data.startDate);
  const endDate = new Date(parsed.data.endDate);

  if (endDate <= startDate) {
    return NextResponse.json(
      { error: "End date must be after start date" },
      { status: 400 },
    );
  }

  // Determine initial status
  const now = new Date();
  let status: CycleStatus = CycleStatus.UPCOMING;
  if (startDate <= now && endDate > now) {
    // Check no active cycle exists
    const activeCount = await prisma.cycle.count({
      where: { projectId, status: CycleStatus.ACTIVE },
    });
    if (activeCount > 0) {
      return NextResponse.json(
        { error: "Only one active cycle allowed per project" },
        { status: 400 },
      );
    }
    status = CycleStatus.ACTIVE;
  } else if (endDate <= now) {
    status = CycleStatus.COMPLETED;
  }

  const cycle = await prisma.cycle.create({
    data: {
      projectId,
      name: parsed.data.name,
      startDate,
      endDate,
      status,
    },
  });

  return NextResponse.json(cycle, { status: 201 });
}
