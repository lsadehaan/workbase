"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

interface TableViewProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  labels: Label[];
  currentUserId: string;
  isAdmin: boolean;
  filters?: FilterState;
  cycles?: CycleSummary[];
  cycleId?: string;
  onTaskMutated?: () => void;
}

const PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"] as const;

const priorityConfig: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Urgent", color: "text-red-600 bg-red-50" },
  HIGH: { label: "High", color: "text-orange-600 bg-orange-50" },
  MEDIUM: { label: "Medium", color: "text-yellow-600 bg-yellow-50" },
  LOW: { label: "Low", color: "text-blue-600 bg-blue-50" },
  NONE: { label: "None", color: "text-gray-400 bg-gray-50" },
};

interface ColumnDef {
  key: string;
  label: string;
  defaultWidth: number;
  minWidth: number;
}

const ALL_COLUMNS: ColumnDef[] = [
  { key: "title", label: "Title", defaultWidth: 280, minWidth: 120 },
  { key: "status", label: "Status", defaultWidth: 120, minWidth: 80 },
  { key: "priority", label: "Priority", defaultWidth: 100, minWidth: 70 },
  { key: "assignee", label: "Assignee", defaultWidth: 150, minWidth: 80 },
  { key: "labels", label: "Labels", defaultWidth: 140, minWidth: 60 },
  { key: "dueDate", label: "Due Date", defaultWidth: 110, minWidth: 80 },
  { key: "created", label: "Created", defaultWidth: 110, minWidth: 80 },
];

interface SortSpec {
  key: string;
  dir: "asc" | "desc";
}

export function TableView({ projectId, statuses, members, labels, currentUserId, isAdmin, filters, cycles, cycleId, onTaskMutated }: TableViewProps) {
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [visibleCols, setVisibleCols] = useState<Set<string>>(
    () => new Set(ALL_COLUMNS.map((c) => c.key)),
  );
  const [colWidths, setColWidths] = useState<Record<string, number>>(
    () => Object.fromEntries(ALL_COLUMNS.map((c) => [c.key, c.defaultWidth])),
  );
  const [sorts, setSorts] = useState<SortSpec[]>([]);
  const [editingCell, setEditingCell] = useState<{ taskId: string; col: string } | null>(null);
  const [showColMenu, setShowColMenu] = useState(false);

  const resizingRef = useRef<{ key: string; startX: number; startWidth: number } | null>(null);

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

  const applySorts = useCallback((tasks: TaskItem[]): TaskItem[] => {
    if (sorts.length === 0) return tasks;
    return [...tasks].sort((a, b) => {
      for (const s of sorts) {
        let cmp = 0;
        if (s.key === "title") cmp = a.title.localeCompare(b.title);
        else if (s.key === "status") cmp = a.status.name.localeCompare(b.status.name);
        else if (s.key === "priority") cmp = PRIORITIES.indexOf(a.priority as typeof PRIORITIES[number]) - PRIORITIES.indexOf(b.priority as typeof PRIORITIES[number]);
        else if (s.key === "assignee") cmp = (a.assignee?.name ?? a.assignee?.email ?? "zzz").localeCompare(b.assignee?.name ?? b.assignee?.email ?? "zzz");
        else if (s.key === "dueDate") cmp = (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
        else if (s.key === "created") cmp = a.createdAt.localeCompare(b.createdAt);

        if (cmp !== 0) return s.dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });
  }, [sorts]);

  const tasks = applySorts(applyFilters(allTasks));

  const fetchTasks = useCallback(async () => {
    const res = await fetch(`/api/tasks?projectId=${projectId}${cycleId ? `&cycleId=${cycleId}` : ""}`, { cache: "no-store" });
    if (res.ok) {
      setAllTasks(await res.json());
    }
    setLoading(false);
  }, [projectId, cycleId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tasks?projectId=${projectId}${cycleId ? `&cycleId=${cycleId}` : ""}`, { cache: "no-store" });
      if (cancelled) return;
      if (!res.ok) {
        setLoading(false);
        return;
      }
      setAllTasks(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId, cycleId]);

  // Column resize handlers
  function handleResizeStart(key: string, e: React.MouseEvent) {
    e.preventDefault();
    resizingRef.current = { key, startX: e.clientX, startWidth: colWidths[key] };

    function onMove(ev: MouseEvent) {
      if (!resizingRef.current) return;
      const col = ALL_COLUMNS.find((c) => c.key === resizingRef.current!.key);
      const min = col?.minWidth ?? 50;
      const newWidth = Math.max(min, resizingRef.current.startWidth + ev.clientX - resizingRef.current.startX);
      setColWidths((prev) => ({ ...prev, [resizingRef.current!.key]: newWidth }));
    }

    function onUp() {
      resizingRef.current = null;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    }

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  function handleSort(key: string, shiftKey: boolean) {
    setSorts((prev) => {
      const existing = prev.find((s) => s.key === key);
      if (shiftKey) {
        // Multi-sort: toggle or add
        if (existing) {
          if (existing.dir === "asc") return prev.map((s) => s.key === key ? { ...s, dir: "desc" as const } : s);
          return prev.filter((s) => s.key !== key);
        }
        return [...prev, { key, dir: "asc" as const }];
      }
      // Single sort
      if (existing?.dir === "asc") return [{ key, dir: "desc" }];
      if (existing?.dir === "desc") return [];
      return [{ key, dir: "asc" }];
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
    if (field === "title") body.title = value;
    if (field === "status") body.statusId = value;
    if (field === "priority") body.priority = value;
    if (field === "assignee") body.assigneeId = value;
    if (field === "dueDate") body.dueDate = value;

    // Optimistic update
    setAllTasks((prev) => prev.map((t) => {
      if (t.id !== taskId) return t;
      if (field === "title") return { ...t, title: value ?? t.title };
      if (field === "status") {
        const s = statuses.find((x) => x.id === value);
        return s ? { ...t, status: s } : t;
      }
      if (field === "priority") return { ...t, priority: value ?? "NONE" };
      if (field === "assignee") {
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

  const columns = ALL_COLUMNS.filter((c) => visibleCols.has(c.key));

  if (loading) {
    return <ListSkeleton rows={8} />;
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

      {/* Column visibility toggle */}
      <div className="mb-2 flex items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setShowColMenu(!showColMenu)}
            className="rounded border px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
          >
            Columns
          </button>
          {showColMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowColMenu(false)}
                aria-hidden
              />
              <div className="absolute left-0 top-full z-20 mt-1 w-44 rounded-md border bg-white py-1 shadow-lg">
                {ALL_COLUMNS.map((col) => (
                  <button
                    key={col.key}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-gray-50"
                    onClick={() => {
                      setVisibleCols((prev) => {
                        const next = new Set(prev);
                        if (next.has(col.key) && next.size > 1) next.delete(col.key);
                        else next.add(col.key);
                        return next;
                      });
                    }}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 items-center justify-center rounded border text-[8px] ${
                        visibleCols.has(col.key)
                          ? "border-blue-500 bg-blue-500 text-white"
                          : "border-gray-300"
                      }`}
                    >
                      {visibleCols.has(col.key) && "\u2713"}
                    </span>
                    {col.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        {sorts.length > 0 && (
          <button
            onClick={() => setSorts([])}
            className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
          >
            Clear sort
          </button>
        )}
      </div>

      {tasks.length === 0 ? (
        <p className="text-sm text-gray-500">
          {allTasks.length > 0 ? "No tasks match the current filters." : "No tasks found."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-max min-w-full text-left text-sm" style={{ tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: 36 }} />
              {columns.map((col) => (
                <col key={col.key} style={{ width: colWidths[col.key] }} />
              ))}
            </colgroup>
            <thead>
              <tr className="border-b bg-gray-50 text-xs font-medium text-gray-500">
                <th className="px-2 py-2">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 rounded border-gray-300"
                    checked={selectedIds.size === tasks.length && tasks.length > 0}
                    onChange={toggleSelectAll}
                  />
                </th>
                {columns.map((col) => {
                  const sortSpec = sorts.find((s) => s.key === col.key);
                  const sortIdx = sorts.findIndex((s) => s.key === col.key);
                  return (
                    <th key={col.key} className="relative select-none px-2 py-2">
                      <button
                        className="flex items-center gap-1"
                        onClick={(e) => handleSort(col.key, e.shiftKey)}
                        title={`Sort by ${col.label}${sorts.length > 0 ? " (Shift+click for multi-sort)" : ""}`}
                      >
                        {col.label}
                        {sortSpec && (
                          <span className="text-blue-500">
                            {sortSpec.dir === "asc" ? "\u2191" : "\u2193"}
                            {sorts.length > 1 && <sup className="text-[9px]">{sortIdx + 1}</sup>}
                          </span>
                        )}
                      </button>
                      {/* Resize handle */}
                      <div
                        className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-blue-300"
                        onMouseDown={(e) => handleResizeStart(col.key, e)}
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <TableRow
                  key={task.id}
                  task={task}
                  columns={columns}
                  selected={selectedIds.has(task.id)}
                  statuses={statuses}
                  members={members}
                  editingCell={editingCell}
                  onToggleSelect={() => toggleSelect(task.id)}
                  onOpenDetail={() => setSelectedTaskId(task.id)}
                  onStartEdit={(col) => setEditingCell({ taskId: task.id, col })}
                  onInlineUpdate={(col, value) => handleInlineUpdate(task.id, col, value)}
                  onCancelEdit={() => setEditingCell(null)}
                />
              ))}
            </tbody>
          </table>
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

// --- Table Row ---

interface TableRowProps {
  task: TaskItem;
  columns: ColumnDef[];
  selected: boolean;
  statuses: Status[];
  members: Member[];
  editingCell: { taskId: string; col: string } | null;
  onToggleSelect: () => void;
  onOpenDetail: () => void;
  onStartEdit: (col: string) => void;
  onInlineUpdate: (col: string, value: string | null) => void;
  onCancelEdit: () => void;
}

function TableRow({
  task,
  columns,
  selected,
  statuses,
  members,
  editingCell,
  onToggleSelect,
  onOpenDetail,
  onStartEdit,
  onInlineUpdate,
  onCancelEdit,
}: TableRowProps) {
  const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status.name !== "Done";
  const isEditing = (col: string) => editingCell?.taskId === task.id && editingCell?.col === col;

  function handleKeyDown(e: React.KeyboardEvent, col: string) {
    if (e.key === "Tab") {
      e.preventDefault();
      const idx = columns.findIndex((c) => c.key === col);
      const nextCol = columns[idx + (e.shiftKey ? -1 : 1)];
      if (nextCol && nextCol.key !== "labels" && nextCol.key !== "created") {
        onStartEdit(nextCol.key);
      } else {
        onCancelEdit();
      }
    }
    if (e.key === "Escape") {
      onCancelEdit();
    }
  }

  function renderCell(col: ColumnDef) {
    switch (col.key) {
      case "title":
        if (isEditing("title")) {
          return (
            <input
              type="text"
              className="w-full rounded border px-1 py-0.5 text-sm"
              defaultValue={task.title}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== task.title) onInlineUpdate("title", v);
                else onCancelEdit();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const v = (e.target as HTMLInputElement).value.trim();
                  if (v && v !== task.title) onInlineUpdate("title", v);
                  else onCancelEdit();
                }
                handleKeyDown(e, "title");
              }}
              autoFocus
            />
          );
        }
        return (
          <button
            className="w-full truncate text-left text-sm font-medium text-gray-900 hover:text-blue-600"
            onClick={onOpenDetail}
            onDoubleClick={() => onStartEdit("title")}
          >
            {task.title}
          </button>
        );

      case "status":
        if (isEditing("status")) {
          return (
            <select
              className="w-full rounded border px-1 py-0.5 text-xs"
              defaultValue={task.status.id}
              onChange={(e) => onInlineUpdate("status", e.target.value)}
              onBlur={onCancelEdit}
              onKeyDown={(e) => handleKeyDown(e, "status")}
              autoFocus
            >
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          );
        }
        return (
          <button
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs hover:bg-gray-100"
            onClick={() => onStartEdit("status")}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: task.status.color }} />
            <span className="truncate">{task.status.name}</span>
          </button>
        );

      case "priority":
        if (isEditing("priority")) {
          return (
            <select
              className="w-full rounded border px-1 py-0.5 text-xs"
              defaultValue={task.priority}
              onChange={(e) => onInlineUpdate("priority", e.target.value)}
              onBlur={onCancelEdit}
              onKeyDown={(e) => handleKeyDown(e, "priority")}
              autoFocus
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{priorityConfig[p].label}</option>
              ))}
            </select>
          );
        }
        return (
          <button
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${priority.color}`}
            onClick={() => onStartEdit("priority")}
          >
            {priority.label}
          </button>
        );

      case "assignee":
        if (isEditing("assignee")) {
          return (
            <select
              className="w-full rounded border px-1 py-0.5 text-xs"
              defaultValue={task.assignee?.id ?? ""}
              onChange={(e) => onInlineUpdate("assignee", e.target.value || null)}
              onBlur={onCancelEdit}
              onKeyDown={(e) => handleKeyDown(e, "assignee")}
              autoFocus
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name ?? m.email}</option>
              ))}
            </select>
          );
        }
        return (
          <button
            className="truncate text-xs text-gray-500 hover:text-gray-700"
            onClick={() => onStartEdit("assignee")}
          >
            {task.assignee?.name ?? task.assignee?.email ?? "\u2014"}
          </button>
        );

      case "labels":
        return (
          <div className="flex flex-wrap gap-1">
            {task.labels.length === 0 && <span className="text-xs text-gray-400">{"\u2014"}</span>}
            {task.labels.map((l) => (
              <span
                key={l.id}
                className="rounded-full px-1.5 py-0.5 text-[10px] font-medium text-white"
                style={{ backgroundColor: l.color }}
              >
                {l.name}
              </span>
            ))}
          </div>
        );

      case "dueDate":
        if (isEditing("dueDate")) {
          return (
            <input
              type="date"
              className="w-full rounded border px-1 py-0.5 text-xs"
              defaultValue={task.dueDate ? task.dueDate.split("T")[0] : ""}
              onChange={(e) => {
                const v = e.target.value;
                onInlineUpdate("dueDate", v ? new Date(v).toISOString() : null);
              }}
              onBlur={onCancelEdit}
              onKeyDown={(e) => handleKeyDown(e, "dueDate")}
              autoFocus
            />
          );
        }
        return (
          <button
            className={`text-xs ${isOverdue ? "font-medium text-red-500" : "text-gray-500"} hover:text-gray-700`}
            onClick={() => onStartEdit("dueDate")}
          >
            {task.dueDate
              ? new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "\u2014"}
          </button>
        );

      case "created":
        return (
          <span className="text-xs text-gray-500">
            {new Date(task.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        );

      default:
        return null;
    }
  }

  return (
    <tr className={`border-b hover:bg-gray-50 ${selected ? "bg-blue-50" : ""}`}>
      <td className="px-2 py-2">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 rounded border-gray-300"
          checked={selected}
          onChange={onToggleSelect}
        />
      </td>
      {columns.map((col) => (
        <td key={col.key} className="px-2 py-2">
          {renderCell(col)}
        </td>
      ))}
    </tr>
  );
}
