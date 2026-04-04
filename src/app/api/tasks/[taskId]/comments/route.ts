import { NextResponse } from "next/server";
import { ActivityAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createCommentSchema } from "@/lib/validations/comment";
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

  const comments = await prisma.comment.findMany({
    where: { taskId },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    comments.map((c) => ({
      id: c.id,
      content: c.content,
      author: c.author,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      edited: c.updatedAt.getTime() !== c.createdAt.getTime(),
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

  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const comment = await prisma.comment.create({
    data: {
      taskId,
      authorId: user.id,
      content: parsed.data.content as object,
    },
    include: {
      author: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  // Log activity
  await prisma.activity.create({
    data: {
      projectId: task.projectId,
      taskId,
      userId: user.id,
      action: ActivityAction.COMMENTED,
      metadata: { commentId: comment.id },
    },
  });

  return NextResponse.json(
    {
      id: comment.id,
      content: comment.content,
      author: comment.author,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      edited: false,
    },
    { status: 201 },
  );
}
