import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
    include: { members: { where: { userId: session.user.id } } },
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
        <p className="mt-1 text-sm text-gray-400">
          {project._count.tasks} tasks
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Statuses */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">Workflow Statuses</h2>
          <ul className="space-y-2">
            {project.statuses.map((status) => (
              <li
                key={status.id}
                className="flex items-center gap-2 rounded border px-3 py-2 text-sm"
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: status.color }}
                />
                {status.name}
              </li>
            ))}
          </ul>
        </section>

        {/* Labels */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">Labels</h2>
          {project.labels.length === 0 ? (
            <p className="text-sm text-gray-500">No labels yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {project.labels.map((label) => (
                <span
                  key={label.id}
                  className="rounded-full px-3 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: label.color }}
                >
                  {label.name}
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
