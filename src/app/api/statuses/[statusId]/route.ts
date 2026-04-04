import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateStatusSchema } from "@/lib/validations/project";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getStatusWithAuth(statusId: string, userId: string) {
  const status = await prisma.status.findUnique({
    where: { id: statusId },
    include: {
      project: { select: { workspaceId: true } },
      _count: { select: { tasks: true } },
    },
  });
  if (!status) return null;

  const membership = await getWorkspaceMembership(
    status.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { status, membership };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ statusId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { statusId } = await params;
  const result = await getStatusWithAuth(statusId, user.id);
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

  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.status.update({
      where: { id: statusId },
      data: parsed.data,
    });

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      color: updated.color,
      position: updated.position,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Status name already exists in this project" },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ statusId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { statusId } = await params;
  const result = await getStatusWithAuth(statusId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (result.status._count.tasks > 0) {
    return NextResponse.json(
      { error: "Cannot delete status with existing tasks. Reassign tasks first." },
      { status: 400 },
    );
  }

  await prisma.status.delete({ where: { id: statusId } });

  return new NextResponse(null, { status: 204 });
}
