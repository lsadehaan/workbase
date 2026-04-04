import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workspaceId = request.nextUrl.searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json(
      { error: "workspaceId query parameter is required" },
      { status: 400 },
    );
  }

  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get all projects in workspace with statuses
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: {
      id: true,
      name: true,
      icon: true,
      statuses: { orderBy: { position: "asc" }, select: { id: true, name: true, color: true } },
    },
  });
  const projectIds = projects.map((p) => p.id);

  // All tasks across workspace projects with status info
  const allTasks = await prisma.task.findMany({
    where: { projectId: { in: projectIds } },
    include: {
      status: { select: { id: true, name: true, color: true } },
      project: { select: { id: true, name: true, icon: true } },
    },
  });

  // Overview stats
  const tasksByStatus: Record<string, number> = {};
  let overdueTasks = 0;
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  let createdThisWeek = 0;

  for (const task of allTasks) {
    const statusName = task.status.name;
    tasksByStatus[statusName] = (tasksByStatus[statusName] ?? 0) + 1;

    if (task.dueDate && new Date(task.dueDate) < now && task.status.name !== "Done") {
      overdueTasks++;
    }
    if (new Date(task.createdAt) >= weekAgo) {
      createdThisWeek++;
    }
  }

  // My tasks (assigned to current user)
  const myTasks = allTasks
    .filter((t) => t.assigneeId === user.id)
    .sort((a, b) => {
      // Sort by priority (URGENT first), then due date
      const priorityOrder: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3, NONE: 4 };
      const pDiff = (priorityOrder[a.priority] ?? 4) - (priorityOrder[b.priority] ?? 4);
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    })
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate,
      status: t.status,
      project: t.project,
    }));

  // Recent activity (last 20)
  const activities = await prisma.activity.findMany({
    where: { projectId: { in: projectIds } },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
      task: { select: { id: true, title: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  // Build project statuses map for quick status advance on client
  const projectStatuses: Record<string, { id: string; name: string; color: string }[]> = {};
  for (const p of projects) {
    projectStatuses[p.id] = p.statuses;
  }

  return NextResponse.json({
    overview: {
      totalTasks: allTasks.length,
      tasksByStatus,
      overdueTasks,
      createdThisWeek,
      activeProjects: projects.length,
    },
    projectStatuses,
    myTasks,
    activities: activities.map((a) => ({
      id: a.id,
      action: a.action,
      metadata: a.metadata,
      user: a.user,
      task: a.task,
      project: a.project,
      createdAt: a.createdAt,
    })),
  });
}
