import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WorkspaceRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CycleDetail } from "@/components/cycles/cycle-detail";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}): Promise<Metadata> {
  const { cycleId } = await params;
  const cycle = await prisma.cycle.findUnique({
    where: { id: cycleId },
    select: { name: true },
  });
  return { title: cycle?.name ?? "Cycle" };
}

export default async function CycleDetailPage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string; cycleId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug, projectId, cycleId } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: { members: { where: { userId: session.user.id } } },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  const project = await prisma.project.findUnique({
    where: { id: projectId, workspaceId: workspace.id },
    include: {
      statuses: { orderBy: { position: "asc" } },
    },
  });
  if (!project) notFound();

  // Verify cycle exists and belongs to project
  const cycle = await prisma.cycle.findUnique({
    where: { id: cycleId },
    select: { projectId: true },
  });
  if (!cycle || cycle.projectId !== projectId) notFound();

  const allMembers = await prisma.workspaceMember.findMany({
    where: { workspaceId: workspace.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  const statuses = project.statuses.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
  }));

  const members = allMembers.map((m) => ({
    id: m.user.id,
    name: m.user.name,
    email: m.user.email,
  }));

  const currentMember = workspace.members[0];
  const userIsAdmin =
    currentMember.role === WorkspaceRole.OWNER ||
    currentMember.role === WorkspaceRole.ADMIN;

  const backPath = `/w/${slug}/projects/${projectId}/cycles`;

  return (
    <CycleDetail
      cycleId={cycleId}
      statuses={statuses}
      members={members}
      currentUserId={session.user.id}
      isAdmin={userIsAdmin}
      backPath={backPath}
    />
  );
}
