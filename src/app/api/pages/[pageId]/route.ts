import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updatePageSchema } from "@/lib/validations/page";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getPageWithAuth(pageId: string, userId: string) {
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      project: { select: { workspaceId: true } },
    },
  });
  if (!page) return null;

  const membership = await getWorkspaceMembership(
    page.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { page, membership };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { pageId } = await params;
  const result = await getPageWithAuth(pageId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { page } = result;

  // Get breadcrumb path
  const breadcrumbs: { id: string; title: string; icon: string | null }[] = [];
  let current = page;
  while (current.parentId) {
    const parent = await prisma.page.findUnique({
      where: { id: current.parentId },
      include: { project: { select: { workspaceId: true } } },
    });
    if (!parent) break;
    breadcrumbs.unshift({ id: parent.id, title: parent.title, icon: parent.icon });
    current = parent;
  }

  return NextResponse.json({
    id: page.id,
    title: page.title,
    content: page.content,
    icon: page.icon,
    coverUrl: page.coverUrl,
    parentId: page.parentId,
    position: page.position,
    breadcrumbs,
    createdAt: page.createdAt,
    updatedAt: page.updatedAt,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { pageId } = await params;
  const result = await getPageWithAuth(pageId, user.id);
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

  const parsed = updatePageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Validate parentId if changing
  if (parsed.data.parentId !== undefined && parsed.data.parentId !== null) {
    // Can't be own parent
    if (parsed.data.parentId === pageId) {
      return NextResponse.json(
        { error: "A page cannot be its own parent" },
        { status: 400 },
      );
    }
    const parent = await prisma.page.findUnique({
      where: { id: parsed.data.parentId },
      select: { projectId: true },
    });
    if (!parent || parent.projectId !== result.page.projectId) {
      return NextResponse.json(
        { error: "Invalid parent page" },
        { status: 400 },
      );
    }
  }

  const updateData: Record<string, unknown> = {
    lastEditorId: user.id,
  };
  if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
  if (parsed.data.content !== undefined) updateData.content = parsed.data.content as object;
  if (parsed.data.icon !== undefined) updateData.icon = parsed.data.icon;
  if (parsed.data.coverUrl !== undefined) updateData.coverUrl = parsed.data.coverUrl;
  if (parsed.data.parentId !== undefined) updateData.parentId = parsed.data.parentId;
  if (parsed.data.position !== undefined) updateData.position = parsed.data.position;

  const updated = await prisma.page.update({
    where: { id: pageId },
    data: updateData,
  });

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    icon: updated.icon,
    parentId: updated.parentId,
    position: updated.position,
    updatedAt: updated.updatedAt,
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { pageId } = await params;
  const result = await getPageWithAuth(pageId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Delete page and all descendants (cascade handles children via Prisma onDelete: SetNull,
  // but we need to explicitly delete the tree)
  async function deletePageTree(id: string) {
    const children = await prisma.page.findMany({
      where: { parentId: id },
      select: { id: true },
    });
    for (const child of children) {
      await deletePageTree(child.id);
    }
    await prisma.page.delete({ where: { id } });
  }

  await deletePageTree(pageId);

  return new NextResponse(null, { status: 204 });
}
