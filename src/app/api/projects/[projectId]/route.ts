import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateProjectSchema } from "@/lib/validations/project";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
  isAdmin,
} from "@/lib/workspace-auth";

async function getProjectWithAuth(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      statuses: { orderBy: { position: "asc" } },
      labels: { orderBy: { name: "asc" } },
      _count: { select: { tasks: true } },
    },
  });
  if (!project) return null;

  const membership = await getWorkspaceMembership(
    project.workspaceId,
    userId,
  );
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
  const result = await getProjectWithAuth(projectId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { project } = result;
  return NextResponse.json({
    id: project.id,
    name: project.name,
    description: project.description,
    icon: project.icon,
    color: project.color,
    taskCount: project._count.tasks,
    statuses: project.statuses.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      position: s.position,
      isDefault: s.isDefault,
    })),
    labels: project.labels.map((l) => ({
      id: l.id,
      name: l.name,
      color: l.color,
    })),
    createdAt: project.createdAt,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const result = await getProjectWithAuth(projectId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const project = await prisma.project.update({
    where: { id: projectId },
    data: parsed.data,
  });

  return NextResponse.json({
    id: project.id,
    name: project.name,
    description: project.description,
    icon: project.icon,
    color: project.color,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const result = await getProjectWithAuth(projectId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!isAdmin(result.membership.role)) {
    return NextResponse.json(
      { error: "Only Admin or Owner can delete projects" },
      { status: 403 },
    );
  }

  await prisma.project.delete({ where: { id: projectId } });

  return new NextResponse(null, { status: 204 });
}
