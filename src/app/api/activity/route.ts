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

  // Get all projects in this workspace
  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: { id: true },
  });
  const projectIds = projects.map((p) => p.id);

  const activities = await prisma.activity.findMany({
    where: { projectId: { in: projectIds } },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
      task: { select: { id: true, title: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json(
    activities.map((a) => ({
      id: a.id,
      action: a.action,
      metadata: a.metadata,
      user: a.user,
      task: a.task,
      project: a.project,
      createdAt: a.createdAt,
    })),
  );
}
