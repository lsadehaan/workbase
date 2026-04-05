"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardSkeleton } from "@/components/ui/skeleton";

interface OverviewStats {
  totalTasks: number;
  tasksByStatus: Record<string, number>;
  overdueTasks: number;
  createdThisWeek: number;
  activeProjects: number;
}

interface MyTask {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  status: { id: string; name: string; color: string };
  project: { id: string; name: string; icon: string | null };
}

interface ActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  user: { id: string; name: string | null; avatarUrl: string | null };
  task: { id: string; title: string } | null;
  project: { id: string; name: string };
  createdAt: string;
}

interface DashboardData {
  overview: OverviewStats;
  projectStatuses: Record<string, { id: string; name: string; color: string }[]>;
  myTasks: MyTask[];
  activities: ActivityItem[];
}

interface DashboardViewProps {
  workspaceId: string;
  slug: string;
  projects: { id: string; name: string }[];
}

const priorityConfig: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Urgent", color: "text-red-600 bg-red-50" },
  HIGH: { label: "High", color: "text-orange-600 bg-orange-50" },
  MEDIUM: { label: "Medium", color: "text-yellow-600 bg-yellow-50" },
  LOW: { label: "Low", color: "text-blue-600 bg-blue-50" },
  NONE: { label: "None", color: "text-gray-400 bg-gray-50" },
};

export function DashboardView({ workspaceId, slug, projects }: DashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/dashboard?workspaceId=${workspaceId}`, {
        cache: "no-store",
      });
      if (cancelled) return;
      if (!res.ok) {
        setLoading(false);
        return;
      }
      setData(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [workspaceId]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return <p className="text-sm text-gray-500">Failed to load dashboard.</p>;
  }

  const { overview, projectStatuses, myTasks, activities } = data;

  // Group my tasks by project
  const tasksByProject = new Map<string, { project: MyTask["project"]; tasks: MyTask[] }>();
  for (const task of myTasks) {
    const existing = tasksByProject.get(task.project.id);
    if (existing) {
      existing.tasks.push(task);
    } else {
      tasksByProject.set(task.project.id, { project: task.project, tasks: [task] });
    }
  }

  return (
    <div className="space-y-8">
      {/* Overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <OverviewCard
          label="Total Tasks"
          value={overview.totalTasks}
          detail={<StatusBreakdown tasksByStatus={overview.tasksByStatus} />}
        />
        <OverviewCard
          label="Overdue"
          value={overview.overdueTasks}
          highlight={overview.overdueTasks > 0}
        />
        <OverviewCard
          label="Created This Week"
          value={overview.createdThisWeek}
        />
        <OverviewCard
          label="Active Projects"
          value={overview.activeProjects}
        />
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-2">
        {projects.length > 0 && (
          <Link
            href={`/w/${slug}/projects/${projects[0].id}`}
            className="rounded-md border px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            + New Task
          </Link>
        )}
        <Link
          href={`/w/${slug}/kb`}
          className="rounded-md border px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          + New Page
        </Link>
        <Link
          href={`/w/${slug}/projects/new`}
          className="rounded-md border px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          + New Project
        </Link>
      </div>

      {/* Two-column layout: My Tasks + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* My Tasks (2/3 width) */}
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold text-gray-900">My Tasks</h2>
          {myTasks.length === 0 ? (
            <p className="text-sm text-gray-500">No tasks assigned to you.</p>
          ) : (
            <div className="space-y-4">
              {Array.from(tasksByProject.values()).map(({ project, tasks }) => (
                <div key={project.id}>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-gray-600">
                    {project.icon && <span>{project.icon}</span>}
                    {project.name}
                  </h3>
                  <div className="space-y-1">
                    {tasks.map((task) => (
                      <MyTaskRow
                        key={task.id}
                        task={task}
                        slug={slug}
                        statuses={projectStatuses[task.project.id] ?? []}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity (1/3 width) */}
        <div>
          <h2 className="mb-3 text-lg font-semibold text-gray-900">Recent Activity</h2>
          {activities.length === 0 ? (
            <p className="text-sm text-gray-500">No activity yet.</p>
          ) : (
            <ul className="space-y-2">
              {activities.map((activity) => (
                <li
                  key={activity.id}
                  className="flex gap-2 rounded-lg border p-2"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700">
                    {(activity.user.name ?? "?")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs">
                      <span className="font-medium text-gray-900">
                        {activity.user.name ?? "Unknown"}
                      </span>{" "}
                      <span className="text-gray-600">
                        {formatActivity(activity)}
                      </span>
                    </p>
                    {activity.task && (
                      <Link
                        href={`/w/${slug}/projects/${activity.project.id}`}
                        className="block truncate text-xs text-blue-600 hover:underline"
                      >
                        {activity.task.title}
                      </Link>
                    )}
                    <p className="text-[10px] text-gray-400">
                      {formatRelativeTime(activity.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function OverviewCard({
  label,
  value,
  highlight,
  detail,
}: {
  label: string;
  value: number;
  highlight?: boolean;
  detail?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-bold ${
          highlight ? "text-red-600" : "text-gray-900"
        }`}
      >
        {value}
      </p>
      {detail && <div className="mt-2">{detail}</div>}
    </div>
  );
}

function StatusBreakdown({
  tasksByStatus,
}: {
  tasksByStatus: Record<string, number>;
}) {
  const entries = Object.entries(tasksByStatus);
  if (entries.length === 0) return null;

  const total = entries.reduce((s, [, c]) => s + c, 0);
  if (total === 0) return null;

  const statusColors: Record<string, string> = {
    Backlog: "#94a3b8",
    Todo: "#64748b",
    "In Progress": "#3b82f6",
    "In Review": "#a855f7",
    Done: "#22c55e",
  };

  return (
    <div className="space-y-1">
      {/* Bar */}
      <div className="flex h-2 overflow-hidden rounded-full">
        {entries.map(([name, count]) => (
          <div
            key={name}
            className="transition-all"
            style={{
              width: `${(count / total) * 100}%`,
              backgroundColor: statusColors[name] ?? "#94a3b8",
            }}
          />
        ))}
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {entries.map(([name, count]) => (
          <span key={name} className="flex items-center gap-1 text-[10px] text-gray-500">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusColors[name] ?? "#94a3b8" }}
            />
            {name} {count}
          </span>
        ))}
      </div>
    </div>
  );
}

function MyTaskRow({
  task,
  slug,
  statuses,
}: {
  task: MyTask;
  slug: string;
  statuses: { id: string; name: string; color: string }[];
}) {
  const [statusName, setStatusName] = useState(task.status.name);
  const [statusColor, setStatusColor] = useState(task.status.color);
  const [statusId, setStatusId] = useState(task.status.id);
  const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    statusName !== "Done";

  async function handleAdvanceStatus() {
    const currentIdx = statuses.findIndex((s) => s.id === statusId);
    if (currentIdx === -1 || currentIdx >= statuses.length - 1) return;

    const nextStatus = statuses[currentIdx + 1];
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusId: nextStatus.id }),
    });
    if (res.ok) {
      setStatusId(nextStatus.id);
      setStatusName(nextStatus.name);
      setStatusColor(nextStatus.color);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-md border px-3 py-2 hover:bg-gray-50">
      {/* Status dot — clickable to advance */}
      <button
        onClick={handleAdvanceStatus}
        title="Advance status"
        className="group flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors hover:bg-gray-100"
        style={{ borderColor: statusColor }}
      >
        {statusName === "Done" && (
          <svg className="h-3 w-3" fill={statusColor} viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>

      {/* Title */}
      <Link
        href={`/w/${slug}/projects/${task.project.id}`}
        className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900 hover:text-blue-600"
      >
        {task.title}
      </Link>

      {/* Priority */}
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${priority.color}`}
      >
        {priority.label}
      </span>

      {/* Due date */}
      {task.dueDate && (
        <span
          className={`shrink-0 text-xs ${
            isOverdue ? "font-medium text-red-500" : "text-gray-400"
          }`}
        >
          {new Date(task.dueDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
        </span>
      )}

      {/* Status label */}
      <span className="shrink-0 text-xs text-gray-400">{statusName}</span>
    </div>
  );
}

function formatActivity(activity: {
  action: string;
  metadata: Record<string, unknown> | null;
}): string {
  switch (activity.action) {
    case "CREATED":
      return "created a task";
    case "STATUS_CHANGED":
      return `changed status to ${activity.metadata?.to ?? "?"}`;
    case "ASSIGNED":
      if (activity.metadata?.to) {
        return `assigned to ${activity.metadata.to}`;
      }
      return "removed assignee";
    case "UPDATED":
      return "updated a task";
    case "COMMENTED":
      return "commented";
    case "DELETED":
      return "deleted a task";
    default:
      return activity.action.toLowerCase();
  }
}

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
