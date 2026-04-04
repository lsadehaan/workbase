import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateLabelSchema } from "@/lib/validations/project";
import {
  canWrite,
  getAuthenticatedUser,
  getWorkspaceMembership,
} from "@/lib/workspace-auth";

async function getLabelWithAuth(labelId: string, userId: string) {
  const label = await prisma.label.findUnique({
    where: { id: labelId },
    include: {
      project: { select: { workspaceId: true } },
    },
  });
  if (!label) return null;

  const membership = await getWorkspaceMembership(
    label.project.workspaceId,
    userId,
  );
  if (!membership) return null;

  return { label, membership };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ labelId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { labelId } = await params;
  const result = await getLabelWithAuth(labelId, user.id);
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

  const parsed = updateLabelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.label.update({
      where: { id: labelId },
      data: parsed.data,
    });

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      color: updated.color,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Label name already exists in this project" },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ labelId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { labelId } = await params;
  const result = await getLabelWithAuth(labelId, user.id);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!canWrite(result.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.label.delete({ where: { id: labelId } });

  return new NextResponse(null, { status: 204 });
}
