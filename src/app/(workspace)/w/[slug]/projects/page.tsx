import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
      </div>

      {workspace.projects.length === 0 ? (
        <p className="text-gray-500">No projects yet.</p>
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
                {project._count.tasks} tasks
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
