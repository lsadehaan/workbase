import { Prisma, WorkspaceRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateSlug } from "@/lib/slug";
import { createWorkspaceSchema } from "@/lib/validations/workspace";
import { getAuthenticatedUser } from "@/lib/workspace-auth";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workspaces = await prisma.workspace.findMany({
    where: { members: { some: { userId: user.id } } },
    include: {
      members: {
        where: { userId: user.id },
        select: { role: true },
      },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = workspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    logoUrl: ws.logoUrl,
    role: ws.members[0].role,
    memberCount: ws._count.members,
    createdAt: ws.createdAt,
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

  const parsed = createWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const baseSlug = generateSlug(parsed.data.name);
  if (!baseSlug) {
    return NextResponse.json(
      { error: "Name must produce a valid URL slug" },
      { status: 400 },
    );
  }
  let slug = baseSlug;
  let suffix = 0;

  // Ensure unique slug
  while (true) {
    const existing = await prisma.workspace.findUnique({ where: { slug } });
    if (!existing) break;
    suffix++;
    slug = `${baseSlug}-${suffix}`;
  }

  try {
    const workspace = await prisma.workspace.create({
      data: {
        name: parsed.data.name,
        slug,
        members: {
          create: {
            userId: user.id,
            role: WorkspaceRole.OWNER,
          },
        },
      },
      include: {
        members: {
          where: { userId: user.id },
          select: { role: true },
        },
      },
    });

    return NextResponse.json(
      {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        role: workspace.members[0].role,
        createdAt: workspace.createdAt,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Workspace slug already taken" },
        { status: 409 },
      );
    }
    throw error;
  }
}
