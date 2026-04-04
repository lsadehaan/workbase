"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { TaskDetailPanel } from "@/components/tasks/task-detail-panel";

interface CycleData {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "UPCOMING" | "ACTIVE" | "COMPLETED";
  daysRemaining: number;
  statusBreakdown: Record<string, number>;
  tasks: TaskItem[];
  createdAt: string;
}

interface TaskItem {
  id: string;
  title: string;
  priority: string;
  position: number;
  dueDate: string | null;
  status: { id: string; name: string; color: string };
  assignee: { id: string; name: string | null; email: string; avatarUrl: string | null } | null;
  labels: { id: string; name: string; color: string }[];
  subtaskCount: number;
  commentCount: number;
  createdAt: string;
}

interface Status {
  id: string;
  name: string;
  color: string;
}

interface Member {
  id: string;
  name: string | null;
  email: string;
}

interface CycleDetailProps {
  cycleId: string;
  statuses: Status[];
  members: Member[];
  currentUserId: string;
  isAdmin: boolean;
  backPath: string;
}

const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  UPCOMING: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-gray-100 text-gray-500",
};

const priorityConfig: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Urgent", color: "text-red-600" },
  HIGH: { label: "High", color: "text-orange-500" },
  MEDIUM: { label: "Medium", color: "text-yellow-500" },
  LOW: { label: "Low", color: "text-blue-400" },
  NONE: { label: "", color: "" },
};

export function CycleDetail({ cycleId, statuses, members, currentUserId, isAdmin, backPath }: CycleDetailProps) {
  const [cycle, setCycle] = useState<CycleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);

  const fetchCycle = useCallback(async () => {
    const res = await fetch(`/api/cycles/${cycleId}`);
    if (res.ok) setCycle(await res.json());
    setLoading(false);
  }, [cycleId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/cycles/${cycleId}`);
      if (cancelled || !res.ok) return;
      setCycle(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [cycleId]);

  async function handleComplete(moveToBacklog: boolean) {
    setCompleting(true);
    const res = await fetch(`/api/cycles/${cycleId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moveToBacklog }),
    });
    if (res.ok) {
      setShowCompleteDialog(false);
      await fetchCycle();
    }
    setCompleting(false);
  }

  async function removeTask(taskId: string) {
    await fetch(`/api/cycles/${cycleId}/tasks`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId }),
    });
    await fetchCycle();
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-gray-400">Loading cycle...</div>;
  }

  if (!cycle) {
    return <p className="text-gray-500">Cycle not found.</p>;
  }

  const completedCount = cycle.statusBreakdown["Done"] ?? 0;
  const totalTasks = cycle.tasks.length;
  const progress = totalTasks > 0 ? (completedCount / totalTasks) * 100 : 0;
  const start = new Date(cycle.startDate);
  const end = new Date(cycle.endDate);

  // Group tasks by status
  const groupedTasks: Record<string, TaskItem[]> = {};
  for (const s of statuses) {
    const matching = cycle.tasks.filter((t) => t.status.id === s.id);
    if (matching.length > 0) groupedTasks[s.id] = matching;
  }

  return (
    <div>
      {/* Back link */}
      <Link href={backPath} className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        All Cycles
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{cycle.name}</h1>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[cycle.status]}`}>
            {cycle.status.charAt(0) + cycle.status.slice(1).toLowerCase()}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-4 text-sm text-gray-500">
          <span>
            {start.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            {" \u2013 "}
            {end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
          {cycle.status === "ACTIVE" && (
            <span className="font-medium text-blue-600">{cycle.daysRemaining} days remaining</span>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="mb-6 rounded-lg border p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Progress</span>
          <span className="text-sm text-gray-500">{completedCount}/{totalTasks} tasks done</span>
        </div>
        <div className="mb-3 h-2.5 w-full rounded-full bg-gray-100">
          <div
            className="h-2.5 rounded-full bg-green-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Status breakdown */}
        <div className="flex flex-wrap gap-3">
          {Object.entries(cycle.statusBreakdown).map(([name, count]) => {
            const status = statuses.find((s) => s.name === name);
            return (
              <div key={name} className="flex items-center gap-1.5 text-xs text-gray-600">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: status?.color ?? "#94a3b8" }}
                />
                {name}: {count}
              </div>
            );
          })}
        </div>
      </div>

      {/* Complete button */}
      {cycle.status === "ACTIVE" && (
        <div className="mb-6">
          <button
            onClick={() => setShowCompleteDialog(true)}
            className="rounded border border-green-600 px-3 py-1.5 text-sm font-medium text-green-600 hover:bg-green-50"
          >
            Complete Cycle
          </button>
        </div>
      )}

      {/* Complete dialog */}
      {showCompleteDialog && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setShowCompleteDialog(false)} aria-hidden />
          <div className="fixed inset-x-4 top-1/3 z-50 mx-auto max-w-sm rounded-lg bg-white p-6 shadow-xl">
            <h3 className="mb-2 text-lg font-semibold">Complete Cycle</h3>
            {totalTasks - completedCount > 0 ? (
              <>
                <p className="mb-4 text-sm text-gray-600">
                  {totalTasks - completedCount} incomplete task{totalTasks - completedCount > 1 ? "s" : ""} remaining. What would you like to do?
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => handleComplete(true)}
                    disabled={completing}
                    className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Move to backlog
                  </button>
                  <button
                    onClick={() => handleComplete(false)}
                    disabled={completing}
                    className="rounded border px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Leave in cycle
                  </button>
                  <button
                    onClick={() => setShowCompleteDialog(false)}
                    className="rounded px-3 py-2 text-sm text-gray-500 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-4 text-sm text-gray-600">All tasks are done. Complete this cycle?</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleComplete(false)}
                    disabled={completing}
                    className="rounded bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    Complete
                  </button>
                  <button
                    onClick={() => setShowCompleteDialog(false)}
                    className="rounded px-3 py-2 text-sm text-gray-500 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Task list grouped by status */}
      {totalTasks === 0 ? (
        <p className="text-sm text-gray-500">No tasks in this cycle. Add tasks from the task detail view.</p>
      ) : (
        <div className="space-y-4">
          {statuses.map((status) => {
            const tasks = groupedTasks[status.id];
            if (!tasks) return null;

            return (
              <div key={status.id}>
                <div className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-700">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
                  {status.name}
                  <span className="text-xs font-normal text-gray-400">{tasks.length}</span>
                </div>
                <div className="divide-y rounded-lg border">
                  {tasks.map((task) => {
                    const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;
                    return (
                      <div key={task.id} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50">
                        <button
                          className="min-w-0 flex-1 truncate text-left text-sm font-medium text-gray-900 hover:text-blue-600"
                          onClick={() => setSelectedTaskId(task.id)}
                        >
                          {task.title}
                        </button>
                        {priority.label && (
                          <span className={`shrink-0 text-xs font-medium ${priority.color}`}>{priority.label}</span>
                        )}
                        {task.assignee && (
                          <span className="shrink-0 text-xs text-gray-500">{task.assignee.name ?? task.assignee.email}</span>
                        )}
                        <button
                          onClick={() => removeTask(task.id)}
                          className="shrink-0 text-xs text-gray-300 hover:text-red-500"
                          title="Remove from cycle"
                        >
                          {"\u2715"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTaskId && (
        <TaskDetailPanel
          taskId={selectedTaskId}
          statuses={statuses}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={fetchCycle}
        />
      )}
    </div>
  );
}
