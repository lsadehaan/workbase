import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { KbWorkspace } from "@/components/kb/kb-workspace";

export const metadata: Metadata = {
  title: "Knowledgebase",
};

export default async function KnowledgebasePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: {
      members: { where: { userId: session.user.id } },
      projects: { select: { id: true }, take: 1 },
    },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  // Use the first project for now (knowledgebase is per-project)
  const project = workspace.projects[0];
  if (!project) {
    return (
      <div>
        <h1 className="mb-4 text-2xl font-bold">Knowledgebase</h1>
        <p className="text-gray-500">Create a project first to use the knowledgebase.</p>
      </div>
    );
  }

  return (
    <div>
      <KbWorkspace
        projectId={project.id}
        slug={slug}
        initialPageId={null}
      />
    </div>
  );
}
