import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Projects",
};

export default async function ProjectsPage({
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
      projects: {
        include: { _count: { select: { tasks: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!workspace || workspace.members.length === 0) notFound();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Projects</h1>
        <Link
          href={`/w/${slug}/projects/new`}
          className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + New Project
        </Link>
      </div>

      {workspace.projects.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">No projects yet.</p>
          <Link
            href={`/w/${slug}/projects/new`}
            className="mt-4 inline-block rounded-md border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-600 hover:border-blue-300 hover:text-blue-600"
          >
            Create your first project
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspace.projects.map((project) => (
            <Link
              key={project.id}
              href={`/w/${slug}/projects/${project.id}`}
              className="rounded-lg border p-4 transition hover:border-blue-300 hover:shadow-sm"
            >
              <div className="flex items-center gap-2">
                {project.icon && (
                  <span className="text-xl">{project.icon}</span>
                )}
                <h2 className="font-semibold">{project.name}</h2>
              </div>
              {project.description && (
                <p className="mt-1 text-sm text-gray-500 line-clamp-2">
                  {project.description}
                </p>
              )}
              <p className="mt-2 text-xs text-gray-400">
                {project._count.tasks} {project._count.tasks === 1 ? "task" : "tasks"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
