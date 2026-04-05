"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface ActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  user: { id: string; name: string | null; avatarUrl: string | null };
  task: { id: string; title: string } | null;
  project: { id: string; name: string };
  createdAt: string;
}

interface ActivityFeedProps {
  workspaceId: string;
  slug: string;
}

export function ActivityFeed({ workspaceId, slug }: ActivityFeedProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/activity?workspaceId=${workspaceId}`, {
        cache: "no-store",
      });
      if (cancelled) return;
      if (!res.ok) {
        setLoading(false);
        return;
      }
      setActivities(await res.json());
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        Loading activity...
      </div>
    );
  }

  if (activities.length === 0) {
    return <p className="text-sm text-gray-500">No activity yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {activities.map((activity) => (
        <li
          key={activity.id}
          className="flex gap-3 rounded-lg border p-3"
        >
          {/* Avatar */}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">
            {(activity.user.name ?? "?")[0].toUpperCase()}
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-medium text-gray-900">
                {activity.user.name ?? "Unknown"}
              </span>{" "}
              <span className="text-gray-600">
                {formatActivity(activity)}
              </span>
            </p>

            {/* Task link */}
            {activity.task && (
              <Link
                href={`/w/${slug}/projects/${activity.project.id}`}
                className="mt-0.5 block text-sm text-blue-600 hover:underline"
              >
                {activity.task.title}
              </Link>
            )}

            {/* Meta */}
            <p className="mt-0.5 text-xs text-gray-400">
              {activity.project.name} &middot;{" "}
              {new Date(activity.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          </div>
        </li>
      ))}
    </ul>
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
      return `changed status from ${activity.metadata?.from ?? "?"} to ${activity.metadata?.to ?? "?"}`;
    case "ASSIGNED":
      if (activity.metadata?.to) {
        return `assigned to ${activity.metadata.to}`;
      }
      return "removed assignee";
    case "UPDATED":
      return "updated a task";
    case "COMMENTED":
      return "commented on a task";
    case "DELETED":
      return "deleted a task";
    default:
      return activity.action.toLowerCase();
  }
}
