import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DEFAULT_STATUSES } from "@/lib/default-statuses";
import { createProjectSchema } from "@/lib/validations/project";
import {
  canWrite,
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

  const projects = await prisma.project.findMany({
    where: { workspaceId },
    include: {
      _count: { select: { tasks: true } },
      statuses: { orderBy: { position: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    icon: p.icon,
    color: p.color,
    taskCount: p._count.tasks,
    statusCount: p.statuses.length,
    createdAt: p.createdAt,
  }));

  return NextResponse.json(result);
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

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const membership = await getWorkspaceMembership(
    parsed.data.workspaceId,
    user.id,
  );
  if (!membership || !canWrite(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const project = await prisma.project.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      icon: parsed.data.icon,
      workspaceId: parsed.data.workspaceId,
      statuses: {
        create: DEFAULT_STATUSES.map((s) => ({
          name: s.name,
          color: s.color,
          position: s.position,
        })),
      },
    },
    include: {
      statuses: { orderBy: { position: "asc" } },
    },
  });

  return NextResponse.json(
    {
      id: project.id,
      name: project.name,
      description: project.description,
      icon: project.icon,
      color: project.color,
      statuses: project.statuses.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        position: s.position,
      })),
      createdAt: project.createdAt,
    },
    { status: 201 },
  );
}
