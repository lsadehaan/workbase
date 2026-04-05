import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { KbWorkspace } from "@/components/kb/kb-workspace";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pageId: string }>;
}): Promise<Metadata> {
  const { pageId } = await params;
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    select: { title: true },
  });
  return { title: page?.title ?? "Page" };
}

export default async function KnowledgebasePageDetail({
  params,
}: {
  params: Promise<{ slug: string; pageId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug, pageId } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: {
      members: { where: { userId: session.user.id } },
    },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  // Verify page exists and get its project
  const page = await prisma.page.findUnique({
    where: { id: pageId },
    select: { projectId: true, project: { select: { workspaceId: true } } },
  });
  if (!page || page.project.workspaceId !== workspace.id) notFound();

  return (
    <div>
      <KbWorkspace
        projectId={page.projectId}
        slug={slug}
        initialPageId={pageId}
      />
    </div>
  );
}
