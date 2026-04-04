"use client";

import { useCallback, useEffect, useState } from "react";
import { CommentSection } from "./comment-section";

interface TaskDetail {
  id: string;
  title: string;
  description: unknown;
  priority: string;
  position: number;
  dueDate: string | null;
  cycleId: string | null;
  status: { id: string; name: string; color: string };
  assignee: { id: string; name: string | null; email: string; avatarUrl: string | null } | null;
  labels: { id: string; name: string; color: string }[];
  subtasks: { id: string; title: string; completed: boolean; position: number }[];
  activities: {
    id: string;
    action: string;
    metadata: Record<string, unknown> | null;
    user: { id: string; name: string | null };
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

interface CycleSummary {
  id: string;
  name: string;
  status: string;
}

interface TaskDetailPanelProps {
  taskId: string;
  statuses: { id: string; name: string; color: string }[];
  members: { id: string; name: string | null; email: string }[];
  cycles?: CycleSummary[];
  currentUserId: string;
  isAdmin: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

const priorityOptions = ["NONE", "LOW", "MEDIUM", "HIGH", "URGENT"];

export function TaskDetailPanel({
  taskId,
  statuses,
  members,
  cycles,
  currentUserId,
  isAdmin: isAdminUser,
  onClose,
  onUpdated,
}: TaskDetailPanelProps) {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [newSubtask, setNewSubtask] = useState("");

  const fetchTask = useCallback(async () => {
    const res = await fetch(`/api/tasks/${taskId}`);
    if (res.ok) {
      const data = await res.json();
      setTask(data);
      setTitleValue(data.title);
    }
    setLoading(false);
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (cancelled || !res.ok) return;
      const data = await res.json();
      setTask(data);
      setTitleValue(data.title);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [taskId]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function updateField(data: Record<string, unknown>) {
    await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    await fetchTask();
    onUpdated();
  }

  async function saveTitle() {
    if (titleValue.trim() && titleValue !== task?.title) {
      await updateField({ title: titleValue.trim() });
    }
    setEditingTitle(false);
  }

  async function addSubtask() {
    if (!newSubtask.trim()) return;
    await fetch(`/api/tasks/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newSubtask.trim() }),
    });
    setNewSubtask("");
    await fetchTask();
  }

  async function toggleSubtask(subtaskId: string, completed: boolean) {
    await fetch(`/api/subtasks/${subtaskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !completed }),
    });
    await fetchTask();
  }

  async function deleteSubtask(subtaskId: string) {
    await fetch(`/api/subtasks/${subtaskId}`, { method: "DELETE" });
    await fetchTask();
  }

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-white shadow-xl md:inset-y-0 md:left-auto md:right-0 md:w-full md:max-w-lg md:border-l">
        <div className="flex h-full items-center justify-center text-gray-400">
          Loading...
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="fixed inset-0 z-50 bg-white shadow-xl md:inset-y-0 md:left-auto md:right-0 md:w-full md:max-w-lg md:border-l">
        <div className="flex h-full items-center justify-center text-gray-400">
          Task not found
        </div>
      </div>
    );
  }

  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20"
        onClick={onClose}
        aria-hidden
      />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-xs text-gray-400">
            {task.status.name}
          </span>
          <button
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Title */}
          {editingTitle ? (
            <input
              className="mb-4 w-full rounded border px-2 py-1 text-lg font-semibold focus:border-blue-400 focus:outline-none"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveTitle();
                if (e.key === "Escape") {
                  setTitleValue(task.title);
                  setEditingTitle(false);
                }
              }}
              autoFocus
            />
          ) : (
            <h2
              className="mb-4 cursor-pointer text-lg font-semibold hover:text-blue-600"
              onClick={() => setEditingTitle(true)}
            >
              {task.title}
            </h2>
          )}

          {/* Properties */}
          <div className="mb-6 space-y-3">
            {/* Status */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-xs text-gray-500">Status</span>
              <select
                className="rounded border px-2 py-1 text-sm"
                value={task.status.id}
                onChange={(e) => updateField({ statusId: e.target.value })}
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-xs text-gray-500">Priority</span>
              <select
                className="rounded border px-2 py-1 text-sm"
                value={task.priority}
                onChange={(e) => updateField({ priority: e.target.value })}
              >
                {priorityOptions.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0) + p.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Assignee */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-xs text-gray-500">Assignee</span>
              <select
                className="rounded border px-2 py-1 text-sm"
                value={task.assignee?.id ?? ""}
                onChange={(e) =>
                  updateField({
                    assigneeId: e.target.value || null,
                  })
                }
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name ?? m.email}
                  </option>
                ))}
              </select>
            </div>

            {/* Due Date */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-xs text-gray-500">Due date</span>
              <input
                type="date"
                className="rounded border px-2 py-1 text-sm"
                value={task.dueDate ? task.dueDate.slice(0, 10) : ""}
                onChange={(e) =>
                  updateField({
                    dueDate: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : null,
                  })
                }
              />
            </div>

            {/* Cycle */}
            {cycles && cycles.length > 0 && (
              <div className="flex items-center gap-3">
                <span className="w-20 text-xs text-gray-500">Cycle</span>
                <select
                  className="rounded border px-2 py-1 text-sm"
                  value={task.cycleId ?? ""}
                  onChange={(e) =>
                    updateField({ cycleId: e.target.value || null })
                  }
                >
                  <option value="">No cycle</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.status.charAt(0) + c.status.slice(1).toLowerCase()})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Labels */}
          {task.labels.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-2 text-xs font-medium text-gray-500">Labels</h3>
              <div className="flex flex-wrap gap-1">
                {task.labels.map((label) => (
                  <span
                    key={label.id}
                    className="rounded-full px-2 py-0.5 text-xs font-medium text-white"
                    style={{ backgroundColor: label.color }}
                  >
                    {label.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Subtasks */}
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-2">
              <h3 className="text-xs font-medium text-gray-500">Subtasks</h3>
              {task.subtasks.length > 0 && (
                <span className="text-xs text-gray-400">
                  {completedSubtasks}/{task.subtasks.length}
                </span>
              )}
            </div>

            {task.subtasks.length > 0 && (
              <div className="mb-2 h-1.5 w-full rounded-full bg-gray-100">
                <div
                  className="h-1.5 rounded-full bg-green-500 transition-all"
                  style={{
                    width: `${(completedSubtasks / task.subtasks.length) * 100}%`,
                  }}
                />
              </div>
            )}

            <ul className="space-y-1">
              {task.subtasks.map((subtask) => (
                <li
                  key={subtask.id}
                  className="flex items-center gap-2 rounded px-1 py-1 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={subtask.completed}
                    onChange={() => toggleSubtask(subtask.id, subtask.completed)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <span
                    className={`flex-1 text-sm ${
                      subtask.completed ? "text-gray-400 line-through" : ""
                    }`}
                  >
                    {subtask.title}
                  </span>
                  <button
                    onClick={() => deleteSubtask(subtask.id)}
                    className="text-xs text-gray-300 hover:text-red-500"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addSubtask();
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                placeholder="Add subtask..."
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                className="flex-1 rounded border px-2 py-1 text-sm focus:border-blue-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded bg-gray-100 px-2 py-1 text-sm text-gray-600 hover:bg-gray-200"
              >
                Add
              </button>
            </form>
          </div>

          {/* Comments */}
          <div className="mb-6">
            <CommentSection
              taskId={taskId}
              currentUserId={currentUserId}
              isAdmin={isAdminUser}
            />
          </div>

          {/* Activity */}
          <div>
            <h3 className="mb-2 text-xs font-medium text-gray-500">Activity</h3>
            {task.activities.length === 0 ? (
              <p className="text-xs text-gray-400">No activity yet.</p>
            ) : (
              <ul className="space-y-2">
                {task.activities.map((activity) => (
                  <li key={activity.id} className="text-xs text-gray-500">
                    <span className="font-medium text-gray-700">
                      {activity.user.name ?? "Unknown"}
                    </span>{" "}
                    {formatActivity(activity)}
                    <span className="ml-1 text-gray-400">
                      {new Date(activity.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function formatActivity(activity: {
  action: string;
  metadata: Record<string, unknown> | null;
}): string {
  switch (activity.action) {
    case "CREATED":
      return "created this task";
    case "STATUS_CHANGED":
      return `changed status from ${activity.metadata?.from ?? "?"} to ${activity.metadata?.to ?? "?"}`;
    case "ASSIGNED":
      if (activity.metadata?.to) {
        return `assigned to ${activity.metadata.to}`;
      }
      return "removed assignee";
    case "UPDATED":
      return "updated this task";
    default:
      return activity.action.toLowerCase();
  }
}
