import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { WorkspaceSelector } from "./workspace-selector";

export const metadata: Metadata = {
  title: "Select Workspace",
};

export default async function WorkspacesPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const workspaces = await prisma.workspace.findMany({
    where: { members: { some: { userId: session.user.id } } },
    include: {
      members: { where: { userId: session.user.id }, select: { role: true } },
      _count: { select: { projects: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <WorkspaceSelector
      workspaces={workspaces.map((ws) => ({
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        role: ws.members[0].role,
        projectCount: ws._count.projects,
      }))}
      userName={session.user.name ?? session.user.email ?? ""}
    />
  );
}
