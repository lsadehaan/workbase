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

  const q = request.nextUrl.searchParams.get("q")?.trim();
  const workspaceId = request.nextUrl.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json(
      { error: "workspaceId query parameter is required" },
      { status: 400 },
    );
  }

  if (!q || q.length < 1) {
    return NextResponse.json({ tasks: [], pages: [] });
  }

  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get all projects in this workspace
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true, name: true },
  });
  const projectIds = projects.map((p) => p.id);

  // Search tasks by title (case-insensitive)
  const tasks = await prisma.task.findMany({
    where: {
      projectId: { in: projectIds },
      title: { contains: q, mode: "insensitive" },
    },
    include: {
      status: { select: { id: true, name: true, color: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  // Search pages by title (case-insensitive)
  const pages = await prisma.page.findMany({
    where: {
      projectId: { in: projectIds },
      title: { contains: q, mode: "insensitive" },
    },
    include: {
      project: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  return NextResponse.json({
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      project: t.project,
      priority: t.priority,
    })),
    pages: pages.map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon,
      project: p.project,
    })),
  });
}
