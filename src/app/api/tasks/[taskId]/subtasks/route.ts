import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSubtaskSchema } from "@/lib/validations/task";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { workspaceId: true } } },
  });
  if (!task) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await getWorkspaceMembership(
    task.project.workspaceId,
    user.id,
  );
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const subtasks = await prisma.subtask.findMany({
    where: { taskId },
    orderBy: { position: "asc" },
  });

  return NextResponse.json(
    subtasks.map((s) => ({
      id: s.id,
      title: s.title,
      completed: s.completed,
      position: s.position,
    })),
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { workspaceId: true } } },
  });
  if (!task) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await getWorkspaceMembership(
    task.project.workspaceId,
    user.id,
  );
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createSubtaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const maxPos = await prisma.subtask.aggregate({
    where: { taskId },
    _max: { position: true },
  });
  const position = (maxPos._max.position ?? -1) + 1;

  const subtask = await prisma.subtask.create({
    data: {
      taskId,
      title: parsed.data.title,
      position,
    },
  });

  return NextResponse.json(
    {
      id: subtask.id,
      title: subtask.title,
      completed: subtask.completed,
      position: subtask.position,
    },
    { status: 201 },
  );
}
