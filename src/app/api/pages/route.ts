import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createPageSchema } from "@/lib/validations/page";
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

  const pages = await prisma.page.findMany({
    where: { projectId },
    select: {
      id: true,
      title: true,
      icon: true,
      parentId: true,
      position: true,
    },
    orderBy: { position: "asc" },
  });

  return NextResponse.json(pages);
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

  const parsed = createPageSchema.safeParse(body);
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

  // Validate parentId belongs to same project
  if (parsed.data.parentId) {
    const parent = await prisma.page.findUnique({
      where: { id: parsed.data.parentId },
      select: { projectId: true },
    });
    if (!parent || parent.projectId !== parsed.data.projectId) {
      return NextResponse.json(
        { error: "Invalid parent page" },
        { status: 400 },
      );
    }
  }

  // Get max position
  const maxPos = await prisma.page.aggregate({
    where: {
      projectId: parsed.data.projectId,
      parentId: parsed.data.parentId ?? null,
    },
    _max: { position: true },
  });
  const position = (maxPos._max.position ?? -1) + 1;

  const page = await prisma.page.create({
    data: {
      title: parsed.data.title,
      projectId: parsed.data.projectId,
      parentId: parsed.data.parentId ?? null,
      icon: parsed.data.icon ?? null,
      position,
      creatorId: user.id,
      lastEditorId: user.id,
    },
  });

  return NextResponse.json(
    {
      id: page.id,
      title: page.title,
      icon: page.icon,
      parentId: page.parentId,
      position: page.position,
    },
    { status: 201 },
  );
}
