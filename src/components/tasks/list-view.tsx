"use client";

import { useCallback, useEffect, useState } from "react";
import { type TaskItem } from "./task-card";
import { TaskDetailPanel } from "./task-detail-panel";
import { BulkActionsBar } from "./bulk-actions-bar";
import { ListSkeleton } from "@/components/ui/skeleton";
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

interface Label {
  id: string;
  name: string;
  color: string;
}

interface CycleSummary {
  id: string;
  name: string;
  status: string;
}

type GroupBy = "status" | "priority" | "assignee" | "label" | "none";


interface ListViewProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  labels: Label[];
  currentUserId: string;
  isAdmin: boolean;
  filters?: FilterState;
  groupBy?: GroupBy;
  cycles?: CycleSummary[];
  cycleId?: string;
  onTaskMutated?: () => void;
}

const PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"] as const;

const priorityConfig: Record<string, { label: string; icon: string; color: string }> = {
  URGENT: { label: "Urgent", icon: "!!!", color: "text-red-600 bg-red-50" },
  HIGH: { label: "High", icon: "!!", color: "text-orange-600 bg-orange-50" },
  MEDIUM: { label: "Medium", icon: "!", color: "text-yellow-600 bg-yellow-50" },
  LOW: { label: "Low", icon: "-", color: "text-blue-600 bg-blue-50" },
  NONE: { label: "None", icon: "", color: "text-gray-400 bg-gray-50" },
};

interface Group {
  id: string;
  name: string;
  color: string;
  tasks: TaskItem[];
}

export function ListView({ projectId, statuses, members, labels, currentUserId, isAdmin, filters, groupBy = "none", cycles, cycleId, onTaskMutated }: ListViewProps) {
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [editingCell, setEditingCell] = useState<{ taskId: string; field: string } | null>(null);

  const applyFilters = useCallback((tasks: TaskItem[]): TaskItem[] => {
    if (!filters) return tasks;
    return tasks.filter((t) => {
      if (filters.statusIds.length > 0 && !filters.statusIds.includes(t.status.id)) return false;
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

  const taskUrl = `/api/tasks?projectId=${projectId}${cycleId ? `&cycleId=${cycleId}` : ""}`;

  const fetchTasks = useCallback(async () => {
    const res = await fetch(taskUrl, { cache: "no-store" });
    if (res.ok) {
      setAllTasks(await res.json());
    }
    setLoading(false);
  }, [taskUrl]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(taskUrl, { cache: "no-store" });
      if (cancelled) return;
      if (!res.ok) {
        setLoading(false);
        return;
      }
      setAllTasks(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [taskUrl]);

  const buildGroups = useCallback((): Group[] => {
    if (groupBy === "none") {
      return [{ id: "__all", name: "All Tasks", color: "#6b7280", tasks }];
    }
    if (groupBy === "status") {
      return statuses.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        tasks: tasks.filter((t) => t.status.id === s.id),
      }));
    }
    if (groupBy === "priority") {
      return PRIORITIES.map((p) => ({
        id: p,
        name: priorityConfig[p].label,
        color: p === "URGENT" ? "#dc2626" : p === "HIGH" ? "#f97316" : p === "MEDIUM" ? "#eab308" : p === "LOW" ? "#3b82f6" : "#94a3b8",
        tasks: tasks.filter((t) => t.priority === p),
      }));
    }
    if (groupBy === "assignee") {
      const groups: Group[] = members.map((m) => ({
        id: m.id,
        name: m.name ?? m.email,
        color: "#3b82f6",
        tasks: tasks.filter((t) => t.assignee?.id === m.id),
      }));
      groups.push({
        id: "__unassigned",
        name: "Unassigned",
        color: "#94a3b8",
        tasks: tasks.filter((t) => !t.assignee),
      });
      return groups;
    }
    // label
    const groups: Group[] = labels.map((l) => ({
      id: l.id,
      name: l.name,
      color: l.color,
      tasks: tasks.filter((t) => t.labels.some((tl) => tl.id === l.id)),
    }));
    groups.push({
      id: "__no_label",
      name: "No Label",
      color: "#94a3b8",
      tasks: tasks.filter((t) => t.labels.length === 0),
    });
    return groups;
  }, [tasks, groupBy, statuses, members, labels]);

  const groups = buildGroups();

  function toggleGroup(groupId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function toggleSelect(taskId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === tasks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tasks.map((t) => t.id)));
    }
  }

  async function handleInlineUpdate(taskId: string, field: string, value: string | null) {
    setEditingCell(null);
    const body: Record<string, unknown> = {};
    if (field === "statusId") body.statusId = value;
    if (field === "priority") body.priority = value;
    if (field === "assigneeId") body.assigneeId = value;
    if (field === "dueDate") body.dueDate = value;

    // Optimistic update
    setAllTasks((prev) => prev.map((t) => {
      if (t.id !== taskId) return t;
      if (field === "statusId") {
        const s = statuses.find((x) => x.id === value);
        return s ? { ...t, status: s } : t;
      }
      if (field === "priority") return { ...t, priority: value ?? "NONE" };
      if (field === "assigneeId") {
        const m = members.find((x) => x.id === value);
        return { ...t, assignee: m ? { id: m.id, name: m.name, email: m.email, avatarUrl: null } : null };
      }
      if (field === "dueDate") return { ...t, dueDate: value };
      return t;
    }));

    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) await fetchTasks();
  }

  function handleBulkDone() {
    setSelectedIds(new Set());
    fetchTasks();
    onTaskMutated?.();
  }

  if (loading) {
    return <ListSkeleton rows={6} />;
  }

  return (
    <>
      {selectedIds.size > 0 && (
        <BulkActionsBar
          count={selectedIds.size}
          taskIds={[...selectedIds]}
          statuses={statuses}
          members={members}
          labels={labels}
          onDone={handleBulkDone}
          onClear={() => setSelectedIds(new Set())}
        />
      )}

      {tasks.length === 0 ? (
        <p className="text-sm text-gray-500">
          {allTasks.length > 0 ? "No tasks match the current filters." : "No tasks found."}
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            if (group.tasks.length === 0 && groupBy !== "none") return null;
            const isCollapsed = collapsedGroups.has(group.id);

            return (
              <div key={group.id}>
                {/* Group header */}
                {groupBy !== "none" && (
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="mb-1 flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100"
                  >
                    <svg
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${isCollapsed ? "" : "rotate-90"}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: group.color }}
                    />
                    {group.name}
                    <span className="text-xs font-normal text-gray-400">{group.tasks.length}</span>
                  </button>
                )}

                {/* Task rows */}
                {!isCollapsed && (
                  <div className="divide-y rounded-lg border">
                    {/* Header row for first/ungrouped */}
                    {(groupBy === "none" || groups.indexOf(group) === groups.findIndex((g) => g.tasks.length > 0)) && (
                      <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-500">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-gray-300"
                          checked={selectedIds.size === tasks.length && tasks.length > 0}
                          onChange={toggleSelectAll}
                        />
                        <span className="w-5 shrink-0" />
                        <span className="min-w-0 flex-1">Title</span>
                        <span className="hidden w-24 shrink-0 sm:block">Status</span>
                        <span className="hidden w-20 shrink-0 sm:block">Priority</span>
                        <span className="hidden w-28 shrink-0 md:block">Assignee</span>
                        <span className="hidden w-20 shrink-0 md:block">Due</span>
                      </div>
                    )}
                    {group.tasks.map((task) => (
                      <ListRow
                        key={task.id}
                        task={task}
                        selected={selectedIds.has(task.id)}
                        statuses={statuses}
                        members={members}
                        editingCell={editingCell}
                        onToggleSelect={() => toggleSelect(task.id)}
                        onOpenDetail={() => setSelectedTaskId(task.id)}
                        onStartEdit={(field) => setEditingCell({ taskId: task.id, field })}
                        onInlineUpdate={(field, value) => handleInlineUpdate(task.id, field, value)}
                        onCancelEdit={() => setEditingCell(null)}
                      />
                    ))}
                  </div>
                )}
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
          cycles={cycles}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={() => { fetchTasks(); onTaskMutated?.(); }}
        />
      )}
    </>
  );
}

// --- List Row ---

interface ListRowProps {
  task: TaskItem;
  selected: boolean;
  statuses: { id: string; name: string; color: string }[];
  members: { id: string; name: string | null; email: string }[];
  editingCell: { taskId: string; field: string } | null;
  onToggleSelect: () => void;
  onOpenDetail: () => void;
  onStartEdit: (field: string) => void;
  onInlineUpdate: (field: string, value: string | null) => void;
  onCancelEdit: () => void;
}

function ListRow({
  task,
  selected,
  statuses,
  members,
  editingCell,
  onToggleSelect,
  onOpenDetail,
  onStartEdit,
  onInlineUpdate,
  onCancelEdit,
}: ListRowProps) {
  const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status.name !== "Done";
  const isEditing = (field: string) => editingCell?.taskId === task.id && editingCell?.field === field;

  return (
    <div className={`flex items-center gap-2 px-3 py-2 hover:bg-gray-50 ${selected ? "bg-blue-50" : ""}`}>
      {/* Checkbox */}
      <input
        type="checkbox"
        className="h-3.5 w-3.5 shrink-0 rounded border-gray-300"
        checked={selected}
        onChange={onToggleSelect}
      />

      {/* Priority icon */}
      <span className={`w-5 shrink-0 text-center text-xs font-bold ${priority.color.split(" ")[0]}`}>
        {priority.icon}
      </span>

      {/* Title */}
      <button
        className="min-w-0 flex-1 truncate text-left text-sm font-medium text-gray-900 hover:text-blue-600"
        onClick={onOpenDetail}
      >
        {task.title}
        {task.labels.length > 0 && (
          <span className="ml-2 inline-flex gap-1">
            {task.labels.map((l) => (
              <span
                key={l.id}
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: l.color }}
                title={l.name}
              />
            ))}
          </span>
        )}
      </button>

      {/* Status - inline editable */}
      <div className="hidden w-24 shrink-0 sm:block">
        {isEditing("statusId") ? (
          <select
            className="w-full rounded border px-1 py-0.5 text-xs"
            defaultValue={task.status.id}
            onChange={(e) => onInlineUpdate("statusId", e.target.value)}
            onBlur={onCancelEdit}
            autoFocus
          >
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        ) : (
          <button
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs hover:bg-gray-100"
            onClick={() => onStartEdit("statusId")}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: task.status.color }} />
            <span className="truncate">{task.status.name}</span>
          </button>
        )}
      </div>

      {/* Priority - inline editable */}
      <div className="hidden w-20 shrink-0 sm:block">
        {isEditing("priority") ? (
          <select
            className="w-full rounded border px-1 py-0.5 text-xs"
            defaultValue={task.priority}
            onChange={(e) => onInlineUpdate("priority", e.target.value)}
            onBlur={onCancelEdit}
            autoFocus
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{priorityConfig[p].label}</option>
            ))}
          </select>
        ) : (
          <button
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${priority.color}`}
            onClick={() => onStartEdit("priority")}
          >
            {priority.label}
          </button>
        )}
      </div>

      {/* Assignee - inline editable */}
      <div className="hidden w-28 shrink-0 md:block">
        {isEditing("assigneeId") ? (
          <select
            className="w-full rounded border px-1 py-0.5 text-xs"
            defaultValue={task.assignee?.id ?? ""}
            onChange={(e) => onInlineUpdate("assigneeId", e.target.value || null)}
            onBlur={onCancelEdit}
            autoFocus
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name ?? m.email}</option>
            ))}
          </select>
        ) : (
          <button
            className="truncate text-xs text-gray-500 hover:text-gray-700"
            onClick={() => onStartEdit("assigneeId")}
          >
            {task.assignee?.name ?? task.assignee?.email ?? "—"}
          </button>
        )}
      </div>

      {/* Due date - inline editable */}
      <div className="hidden w-20 shrink-0 md:block">
        {isEditing("dueDate") ? (
          <input
            type="date"
            className="w-full rounded border px-1 py-0.5 text-xs"
            defaultValue={task.dueDate ? task.dueDate.split("T")[0] : ""}
            onChange={(e) => {
              const v = e.target.value;
              onInlineUpdate("dueDate", v ? new Date(v).toISOString() : null);
            }}
            onBlur={onCancelEdit}
            autoFocus
          />
        ) : (
          <button
            className={`text-xs ${isOverdue ? "font-medium text-red-500" : "text-gray-500"} hover:text-gray-700`}
            onClick={() => onStartEdit("dueDate")}
          >
            {task.dueDate
              ? new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "—"}
          </button>
        )}
      </div>
    </div>
  );
}
