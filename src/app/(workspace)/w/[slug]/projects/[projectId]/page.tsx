import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { WorkspaceRole, CycleStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ProjectBoard } from "@/components/tasks/project-board";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ projectId: string }>;
}): Promise<Metadata> {
  const { projectId } = await params;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  });
  return { title: project?.name ?? "Project" };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug, projectId } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: {
      members: {
        where: { userId: session.user.id },
      },
    },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  const project = await prisma.project.findUnique({
    where: { id: projectId, workspaceId: workspace.id },
    include: {
      statuses: { orderBy: { position: "asc" } },
      labels: { orderBy: { name: "asc" } },
      _count: { select: { tasks: true } },
    },
  });
  if (!project) notFound();

  // Get workspace members for assignee dropdown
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

  // Fetch cycles for cycle selector and filter
  const cycles = await prisma.cycle.findMany({
    where: {
      projectId,
      status: { in: [CycleStatus.ACTIVE, CycleStatus.UPCOMING] },
    },
    select: { id: true, name: true, status: true },
    orderBy: { startDate: "asc" },
  });

  const activeCycle = cycles.find((c) => c.status === CycleStatus.ACTIVE);

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center gap-2">
          {project.icon && <span className="text-2xl">{project.icon}</span>}
          <h1 className="text-2xl font-bold">{project.name}</h1>
        </div>
        {project.description && (
          <p className="mt-1 text-gray-500">{project.description}</p>
        )}
        <div className="mt-1 flex items-center gap-3 text-sm text-gray-400">
          <span>{project._count.tasks} {project._count.tasks === 1 ? "task" : "tasks"}</span>
          <Link
            href={`/w/${slug}/projects/${projectId}/cycles`}
            className="text-blue-500 hover:text-blue-700"
          >
            Cycles
            {activeCycle && (
              <span className="ml-1 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700">
                {activeCycle.name}
              </span>
            )}
          </Link>
        </div>
      </div>

      <ProjectBoard
        projectId={project.id}
        statuses={statuses}
        members={members}
        labels={project.labels.map((l) => ({ id: l.id, name: l.name, color: l.color }))}
        cycles={cycles.map((c) => ({ id: c.id, name: c.name, status: c.status }))}
        currentUserId={session.user.id}
        isAdmin={userIsAdmin}
      />
    </div>
  );
}
