import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { updateWorkspaceSchema } from "@/lib/validations/workspace";
import {
  getAuthenticatedUser,
  getWorkspaceMembership,
  isAdmin,
} from "@/lib/workspace-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workspaceId } = await params;

  const membership = await getWorkspaceMembership(workspaceId, user.id);
  if (!membership || !isAdmin(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data: { name: parsed.data.name },
  });

  return NextResponse.json({
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
  });
}
