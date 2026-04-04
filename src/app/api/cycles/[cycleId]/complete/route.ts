import { NextResponse } from "next/server";
import { z } from "zod";
import { CycleStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

const completeSchema = z.object({
  moveToBacklog: z.boolean().default(false),
  moveToNextCycleId: z.string().nullish(),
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
  const cycle = await prisma.cycle.findUnique({
    where: { id: cycleId },
    include: {
      project: { select: { id: true, workspaceId: true } },
    },
  });

  if (!cycle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await getWorkspaceMembership(cycle.project.workspaceId, user.id);
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Find incomplete tasks (status != "Done")
  const incompleteTasks = await prisma.task.findMany({
    where: {
      cycleId,
      status: { name: { not: "Done" } },
    },
    select: { id: true },
  });

  const incompleteIds = incompleteTasks.map((t) => t.id);

  // Handle incomplete tasks
  if (incompleteIds.length > 0) {
    if (parsed.data.moveToNextCycleId) {
      // Verify next cycle exists and belongs to same project
      const nextCycle = await prisma.cycle.findUnique({
        where: { id: parsed.data.moveToNextCycleId },
        select: { id: true, projectId: true },
      });

      if (!nextCycle || nextCycle.projectId !== cycle.projectId) {
        return NextResponse.json(
          { error: "Next cycle not found in this project" },
          { status: 400 },
        );
      }

      await prisma.task.updateMany({
        where: { id: { in: incompleteIds } },
        data: { cycleId: parsed.data.moveToNextCycleId },
      });
    } else if (parsed.data.moveToBacklog) {
      // Remove from cycle (back to backlog)
      await prisma.task.updateMany({
        where: { id: { in: incompleteIds } },
        data: { cycleId: null },
      });
    }
    // If neither, incomplete tasks stay in the completed cycle
  }

  // Mark cycle as completed
  const updated = await prisma.cycle.update({
    where: { id: cycleId },
    data: { status: CycleStatus.COMPLETED },
  });

  return NextResponse.json({
    ...updated,
    incompleteTaskCount: incompleteIds.length,
  });
}
