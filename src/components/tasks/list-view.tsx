"use client";

import { useCallback, useEffect, useState } from "react";
import { type TaskItem } from "./task-card";
import { TaskDetailPanel } from "./task-detail-panel";
import type { FilterState } from "./filter-bar";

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

interface ListViewProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  currentUserId: string;
  isAdmin: boolean;
  filters?: FilterState;
}

const priorityConfig: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Urgent", color: "text-red-600 bg-red-50" },
  HIGH: { label: "High", color: "text-orange-600 bg-orange-50" },
  MEDIUM: { label: "Medium", color: "text-yellow-600 bg-yellow-50" },
  LOW: { label: "Low", color: "text-blue-600 bg-blue-50" },
  NONE: { label: "None", color: "text-gray-400 bg-gray-50" },
};

export function ListView({ projectId, statuses, members, currentUserId, isAdmin, filters }: ListViewProps) {
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");

  const applyFilters = useCallback((tasks: TaskItem[]): TaskItem[] => {
    if (!filters) return tasks;
    return tasks.filter((t) => {
      if (filters.assigneeIds.length > 0 && (!t.assignee || !filters.assigneeIds.includes(t.assignee.id))) return false;
      if (filters.priorities.length > 0 && !filters.priorities.includes(t.priority)) return false;
      if (filters.labelIds.length > 0 && !t.labels.some((l) => filters.labelIds.includes(l.id))) return false;
      if (filters.dueDateFilter && t.dueDate) {
        const due = new Date(t.dueDate);
        const now = new Date();
        if (filters.dueDateFilter === "overdue" && due >= now) return false;
        if (filters.dueDateFilter === "today" && due.toDateString() !== now.toDateString()) return false;
        if (filters.dueDateFilter === "this_week") {
          const weekEnd = new Date(now);
          weekEnd.setDate(now.getDate() + (7 - now.getDay()));
          if (due > weekEnd) return false;
        }
      } else if (filters.dueDateFilter && !t.dueDate) {
        return false;
      }
      return true;
    });
  }, [filters]);

  const tasks = applyFilters(allTasks);

  const fetchTasks = useCallback(async () => {
    const params = new URLSearchParams({ projectId });
    if (filterStatus) params.set("statusId", filterStatus);
    if (filterPriority) params.set("priority", filterPriority);

    const res = await fetch(`/api/tasks?${params}`);
    if (res.ok) {
      setAllTasks(await res.json());
    }
    setLoading(false);
  }, [projectId, filterStatus, filterPriority]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const params = new URLSearchParams({ projectId });
      if (filterStatus) params.set("statusId", filterStatus);
      if (filterPriority) params.set("priority", filterPriority);
      const res = await fetch(`/api/tasks?${params}`);
      if (cancelled || !res.ok) return;
      setAllTasks(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId, filterStatus, filterPriority]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        Loading tasks...
      </div>
    );
  }

  return (
    <>
      {/* Filters */}
      <div className="mb-4 flex gap-3">
        <select
          className="rounded border px-2 py-1 text-sm"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          className="rounded border px-2 py-1 text-sm"
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
        >
          <option value="">All priorities</option>
          {Object.keys(priorityConfig).map((p) => (
            <option key={p} value={p}>
              {p.charAt(0) + p.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      {tasks.length === 0 ? (
        <p className="text-sm text-gray-500">No tasks found.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-gray-500">
              <th className="px-3 py-2 font-medium">Title</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Priority</th>
              <th className="px-3 py-2 font-medium">Assignee</th>
              <th className="px-3 py-2 font-medium">Due</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => {
              const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;
              const isOverdue =
                task.dueDate &&
                new Date(task.dueDate) < new Date() &&
                task.status.name !== "Done";

              return (
                <tr
                  key={task.id}
                  className="cursor-pointer border-b hover:bg-gray-50"
                  onClick={() => setSelectedTaskId(task.id)}
                >
                  <td className="px-3 py-2 font-medium text-gray-900">
                    {task.title}
                    {task.labels.length > 0 && (
                      <span className="ml-2 inline-flex gap-1">
                        {task.labels.map((l) => (
                          <span
                            key={l.id}
                            className="rounded-full px-1.5 py-0.5 text-[10px] font-medium text-white"
                            style={{ backgroundColor: l.color }}
                          >
                            {l.name}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: task.status.color }}
                      />
                      {task.status.name}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-medium ${priority.color}`}
                    >
                      {priority.label}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-500">
                    {task.assignee?.name ?? task.assignee?.email ?? "—"}
                  </td>
                  <td
                    className={`px-3 py-2 ${isOverdue ? "font-medium text-red-500" : "text-gray-500"}`}
                  >
                    {task.dueDate
                      ? new Date(task.dueDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {selectedTaskId && (
        <TaskDetailPanel
          taskId={selectedTaskId}
          statuses={statuses}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={fetchTasks}
        />
      )}
    </>
  );
}
