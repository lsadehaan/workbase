import { NextRequest, NextResponse } from "next/server";
import { Priority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createTaskSchema } from "@/lib/validations/task";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

const VALID_PRIORITIES = new Set(Object.values(Priority));

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json(
      { error: "projectId query parameter is required" },
      { status: 400 },
    );
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { workspaceId: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const membership = await getWorkspaceMembership(
    project.workspaceId,
    user.id,
  );
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const statusId = request.nextUrl.searchParams.get("statusId");
  const assigneeId = request.nextUrl.searchParams.get("assigneeId");
  const priority = request.nextUrl.searchParams.get("priority");

  if (priority && !VALID_PRIORITIES.has(priority as Priority)) {
    return NextResponse.json(
      { error: "Invalid priority value" },
      { status: 400 },
    );
  }

  const where: Record<string, unknown> = { projectId };
  if (statusId) where.statusId = statusId;
  if (assigneeId) where.assigneeId = assigneeId;
  if (priority) where.priority = priority;

  const cycleId = request.nextUrl.searchParams.get("cycleId");
  if (cycleId) where.cycleId = cycleId;

  const tasks = await prisma.task.findMany({
    where,
    include: {
      status: { select: { id: true, name: true, color: true } },
      assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
      labels: { include: { label: { select: { id: true, name: true, color: true } } } },
      subtasks: { select: { completed: true } },
      _count: { select: { comments: true } },
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(
    tasks.map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      position: t.position,
      dueDate: t.dueDate,
      cycleId: t.cycleId,
      status: t.status,
      assignee: t.assignee,
      labels: t.labels.map((tl) => tl.label),
      subtaskCount: t.subtasks.length,
      subtaskCompletedCount: t.subtasks.filter((s) => s.completed).length,
      commentCount: t._count.comments,
      createdAt: t.createdAt,
    })),
  );
}

export async function POST(request: Request) {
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

  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const project = await prisma.project.findUnique({
    where: { id: parsed.data.projectId },
    select: { workspaceId: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const membership = await getWorkspaceMembership(
    project.workspaceId,
    user.id,
  );
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Validate statusId belongs to this project
  const status = await prisma.status.findUnique({
    where: { id: parsed.data.statusId },
    select: { projectId: true },
  });
  if (!status || status.projectId !== parsed.data.projectId) {
    return NextResponse.json(
      { error: "Invalid status for this project" },
      { status: 400 },
    );
  }

  // Validate assigneeId is a workspace member
  if (parsed.data.assigneeId) {
    const assigneeMembership = await getWorkspaceMembership(
      project.workspaceId,
      parsed.data.assigneeId,
    );
    if (!assigneeMembership) {
      return NextResponse.json(
        { error: "Assignee is not a workspace member" },
        { status: 400 },
      );
    }
  }

  // Get max position for this status column
  const maxPos = await prisma.task.aggregate({
    where: { projectId: parsed.data.projectId, statusId: parsed.data.statusId },
    _max: { position: true },
  });
  const position = (maxPos._max.position ?? -1) + 1;

  const task = await prisma.task.create({
    data: {
      title: parsed.data.title,
      projectId: parsed.data.projectId,
      statusId: parsed.data.statusId,
      priority: parsed.data.priority,
      assigneeId: parsed.data.assigneeId ?? undefined,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
      description: parsed.data.description ?? undefined,
      position,
    },
    include: {
      status: { select: { id: true, name: true, color: true } },
      assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });

  // Log activity
  await prisma.activity.create({
    data: {
      projectId: parsed.data.projectId,
      taskId: task.id,
      userId: user.id,
      action: "CREATED",
    },
  });

  return NextResponse.json(
    {
      id: task.id,
      title: task.title,
      priority: task.priority,
      position: task.position,
      dueDate: task.dueDate,
      status: task.status,
      assignee: task.assignee,
      createdAt: task.createdAt,
    },
    { status: 201 },
  );
}
