import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ActivityFeed } from "@/components/activity/activity-feed";

export const metadata: Metadata = {
  title: "Activity",
};

export default async function ActivityPage({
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
    },
  });
  if (!workspace || workspace.members.length === 0) notFound();

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Activity</h1>
      <ActivityFeed workspaceId={workspace.id} slug={slug} />
    </div>
  );
}
