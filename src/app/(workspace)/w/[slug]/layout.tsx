import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/search/command-palette";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { slug } = await params;

  const workspace = await prisma.workspace.findUnique({
    where: { slug },
    include: {
      members: { where: { userId: session.user.id } },
      projects: { select: { id: true, name: true }, orderBy: { name: "asc" } },
    },
  });

  if (!workspace || workspace.members.length === 0) {
    notFound();
  }

  return (
    <div className="flex h-screen">
      <Sidebar workspaceName={workspace.name} workspaceSlug={workspace.slug} />
      <main className="min-w-0 flex-1 overflow-auto px-4 pb-6 pt-16 md:p-6">{children}</main>
      <CommandPalette
        workspaceId={workspace.id}
        slug={workspace.slug}
        projects={workspace.projects}
      />
    </div>
  );
}
