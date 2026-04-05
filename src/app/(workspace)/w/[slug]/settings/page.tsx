import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { WorkspaceSettings } from "./workspace-settings";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage({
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
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!workspace) notFound();

  const currentMember = workspace.members.find(
    (m) => m.userId === session.user.id,
  );
  if (!currentMember) notFound();

  const members = workspace.members.map((m) => ({
    userId: m.user.id,
    name: m.user.name,
    email: m.user.email,
    avatarUrl: m.user.avatarUrl,
    role: m.role,
  }));

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">Workspace Settings</h1>

      <WorkspaceSettings
        workspace={{ id: workspace.id, name: workspace.name, slug: workspace.slug }}
        members={members}
        currentUserId={session.user.id}
        currentUserRole={currentMember.role}
      />
    </div>
  );
}
