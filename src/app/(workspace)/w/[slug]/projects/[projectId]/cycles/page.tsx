import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CycleList } from "@/components/cycles/cycle-list";

export const metadata: Metadata = {
  title: "Cycles",
};

export default async function CyclesPage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug, projectId } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: { members: { where: { userId: session.user.id } } },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  const project = await prisma.project.findUnique({
    where: { id: projectId, workspaceId: workspace.id },
    select: { id: true, name: true },
  });
  if (!project) notFound();

  const basePath = `/w/${slug}/projects/${projectId}`;

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-gray-500">{project.name}</p>
        <h1 className="text-2xl font-bold">Cycles</h1>
      </div>
      <CycleList projectId={projectId} basePath={basePath} />
    </div>
  );
}
