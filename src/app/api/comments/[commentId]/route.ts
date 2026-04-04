import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateCommentSchema } from "@/lib/validations/comment";
import {
  getAuthenticatedUser,
  getWorkspaceMembership,
  isAdmin,
} from "@/lib/workspace-auth";

async function getCommentWithAuth(commentId: string, userId: string) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    include: {
      task: {
        include: { project: { select: { workspaceId: true } } },
      },
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });
  if (!comment) return null;

  const membership = await getWorkspaceMembership(
    comment.task.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { comment, membership };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ commentId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await params;
  const result = await getCommentWithAuth(commentId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Only the author can edit their comment
  if (result.comment.authorId !== user.id) {
    return NextResponse.json(
      { error: "Only the comment author can edit" },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content: parsed.data.content as object },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  return NextResponse.json({
    id: updated.id,
    content: updated.content,
    author: updated.author,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
    edited: updated.updatedAt.getTime() !== updated.createdAt.getTime(),
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ commentId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await params;
  const result = await getCommentWithAuth(commentId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Author or admin can delete
  const isAuthor = result.comment.authorId === user.id;
  const hasAdminRole = isAdmin(result.membership.role);
  if (!isAuthor && !hasAdminRole) {
    return NextResponse.json(
      { error: "Only the comment author or an admin can delete" },
      { status: 403 },
    );
  }

  await prisma.comment.delete({ where: { id: commentId } });

  return new NextResponse(null, { status: 204 });
}
