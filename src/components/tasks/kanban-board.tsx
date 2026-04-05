"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { toast } from "sonner";
import { TaskCard, type TaskItem } from "./task-card";
import { TaskDetailPanel } from "./task-detail-panel";
import { KanbanSkeleton } from "@/components/ui/skeleton";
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

type GroupBy = "status" | "priority" | "assignee" | "label";

interface Column {
  id: string;
  name: string;
  color: string;
  tasks: TaskItem[];
}

interface KanbanBoardProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  labels: { id: string; name: string; color: string }[];
  currentUserId: string;
  isAdmin: boolean;
  filters?: FilterState;
  groupBy?: GroupBy;
  cycleId?: string;
  onTaskMutated?: () => void;
}

const PRIORITY_COLUMNS = [
  { id: "URGENT", name: "Urgent", color: "#dc2626" },
  { id: "HIGH", name: "High", color: "#f97316" },
  { id: "MEDIUM", name: "Medium", color: "#eab308" },
  { id: "LOW", name: "Low", color: "#3b82f6" },
  { id: "NONE", name: "None", color: "#94a3b8" },
];

export function KanbanBoard({ projectId, statuses, members, labels, currentUserId, isAdmin, filters, groupBy = "status", cycleId, onTaskMutated }: KanbanBoardProps) {
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [collapsedColumns, setCollapsedColumns] = useState<Set<string>>(new Set());
  const [inlineCreateColumn, setInlineCreateColumn] = useState<string | null>(null);
  const [inlineTitle, setInlineTitle] = useState("");
  const [creatingInline, setCreatingInline] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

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

  const taskUrl = `/api/tasks?projectId=${projectId}${cycleId ? `&cycleId=${cycleId}` : ""}`;

  const buildColumns = useCallback((tasks: TaskItem[]): Column[] => {
    const filtered = applyFilters(tasks);

    if (groupBy === "priority") {
      return PRIORITY_COLUMNS.map((col) => ({
        ...col,
        tasks: filtered.filter((t) => t.priority === col.id),
      }));
    }

    if (groupBy === "assignee") {
      const memberCols: Column[] = members.map((m) => ({
        id: m.id,
        name: m.name ?? m.email,
        color: "#3b82f6",
        tasks: filtered.filter((t) => t.assignee?.id === m.id),
      }));
      memberCols.push({
        id: "__unassigned",
        name: "Unassigned",
        color: "#94a3b8",
        tasks: filtered.filter((t) => !t.assignee),
      });
      return memberCols;
    }

    if (groupBy === "label") {
      const labelCols: Column[] = labels.map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
        tasks: filtered.filter((t) => t.labels.some((tl) => tl.id === l.id)),
      }));
      labelCols.push({
        id: "__no_label",
        name: "No Label",
        color: "#94a3b8",
        tasks: filtered.filter((t) => t.labels.length === 0),
      });
      return labelCols;
    }

    // Default: group by status
    return statuses
      .filter((s) => !filters?.statusIds.length || filters.statusIds.includes(s.id))
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        tasks: filtered.filter((t) => t.status.id === s.id),
      }));
  }, [applyFilters, groupBy, statuses, members, labels, filters]);

  const fetchTasks = useCallback(async () => {
    const res = await fetch(taskUrl, { cache: "no-store" });
    if (!res.ok) return;
    const tasks: TaskItem[] = await res.json();
    setAllTasks(tasks);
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

  const columns = buildColumns(allTasks);

  // Build a flat lookup for drag operations
  const tasksByColumnId: Record<string, TaskItem[]> = {};
  for (const col of columns) {
    tasksByColumnId[col.id] = col.tasks;
  }

  function handleDragStart(event: DragStartEvent) {
    const taskId = event.active.id as string;
    const found = allTasks.find((t) => t.id === taskId);
    if (found) setActiveTask(found);
  }

  function handleDragOver(event: DragOverEvent) {
    if (groupBy !== "status") return; // Only allow drag between status columns
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    let sourceStatusId: string | null = null;
    for (const [colId, tasks] of Object.entries(tasksByColumnId)) {
      if (tasks.some((t) => t.id === activeId)) {
        sourceStatusId = colId;
        break;
      }
    }
    if (!sourceStatusId) return;

    let destStatusId: string | null = null;
    for (const [colId, tasks] of Object.entries(tasksByColumnId)) {
      if (colId === overId || tasks.some((t) => t.id === overId)) {
        destStatusId = colId;
        break;
      }
    }
    if (!destStatusId || sourceStatusId === destStatusId) return;

    // Optimistic move
    setAllTasks((prev) => prev.map((t) =>
      t.id === activeId
        ? { ...t, status: { ...t.status, id: destStatusId, name: statuses.find((s) => s.id === destStatusId)?.name ?? t.status.name, color: statuses.find((s) => s.id === destStatusId)?.color ?? t.status.color } }
        : t,
    ));
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null);
    if (groupBy !== "status") return;

    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const task = allTasks.find((t) => t.id === activeId);
    if (!task) return;

    const finalStatusId = task.status.id;
    const colTasks = allTasks.filter((t) => t.status.id === finalStatusId);
    const finalIndex = colTasks.findIndex((t) => t.id === activeId);

    try {
      const res = await fetch(`/api/tasks/${activeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statusId: finalStatusId,
          position: finalIndex >= 0 ? finalIndex : 0,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to update task status. Please try again.");
        await fetchTasks();
      }
    } catch {
      toast.error("Failed to update task status. Please try again.");
      await fetchTasks();
    }
  }

  function toggleCollapse(columnId: string) {
    setCollapsedColumns((prev) => {
      const next = new Set(prev);
      if (next.has(columnId)) next.delete(columnId);
      else next.add(columnId);
      return next;
    });
  }

  async function handleInlineCreate(statusId: string) {
    if (!inlineTitle.trim() || creatingInline) return;
    setCreatingInline(true);

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: inlineTitle.trim(),
        projectId,
        statusId,
        priority: "NONE",
      }),
    });

    if (res.ok) {
      setInlineTitle("");
      setInlineCreateColumn(null);
      await fetchTasks();
      onTaskMutated?.();
    }
    setCreatingInline(false);
  }

  // Keyboard navigation
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (groupBy !== "status") return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        // Open inline create in first visible column
        const firstCol = columns.find((c) => !collapsedColumns.has(c.id));
        if (firstCol) {
          setInlineCreateColumn(firstCol.id);
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [columns, collapsedColumns, groupBy]);

  if (loading) {
    return <KanbanSkeleton />;
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map((column) => {
            const isCollapsed = collapsedColumns.has(column.id);

            if (isCollapsed) {
              return (
                <div
                  key={column.id}
                  className="flex w-10 shrink-0 cursor-pointer flex-col items-center rounded-lg bg-gray-50 py-3"
                  onClick={() => toggleCollapse(column.id)}
                  title={`${column.name} (${column.tasks.length})`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: column.color }}
                  />
                  <span className="mt-1 text-[10px] text-gray-400">
                    {column.tasks.length}
                  </span>
                  <span
                    className="mt-2 text-xs font-medium text-gray-500"
                    style={{ writingMode: "vertical-rl" }}
                  >
                    {column.name}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={column.id}
                className="flex w-64 shrink-0 flex-col rounded-lg bg-gray-50 md:w-72"
              >
                {/* Column header */}
                <div className="flex items-center gap-2 px-3 py-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: column.color }}
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {column.name}
                  </span>
                  <span className="text-xs text-gray-400">{column.tasks.length}</span>
                  <button
                    onClick={() => toggleCollapse(column.id)}
                    className="ml-auto rounded p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-600"
                    title="Collapse column"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                </div>

                {/* Tasks */}
                <SortableContext
                  items={column.tasks.map((t) => t.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <DroppableColumn id={column.id} dropEnabled={groupBy === "status"}>
                    {column.tasks.length === 0 && (
                      <p className="py-4 text-center text-xs text-gray-400">No tasks</p>
                    )}
                    {column.tasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onClick={(t) => setSelectedTaskId(t.id)}
                      />
                    ))}
                  </DroppableColumn>
                </SortableContext>

                {/* Inline create — only for status grouping where column.id is a valid statusId */}
                {groupBy === "status" && (
                  inlineCreateColumn === column.id ? (
                    <div className="border-t px-2 py-2">
                      <input
                        type="text"
                        placeholder="Task title..."
                        className="w-full rounded border px-2 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                        value={inlineTitle}
                        onChange={(e) => setInlineTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleInlineCreate(column.id);
                          if (e.key === "Escape") {
                            setInlineCreateColumn(null);
                            setInlineTitle("");
                          }
                        }}
                        autoFocus
                        disabled={creatingInline}
                      />
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setInlineCreateColumn(column.id);
                        setInlineTitle("");
                      }}
                      className="mx-2 mb-2 rounded py-1.5 text-xs text-gray-400 hover:bg-gray-200 hover:text-gray-600"
                    >
                      + New Task
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>

        <DragOverlay>
          {activeTask && (
            <div className="rounded-lg border bg-white p-3 shadow-lg opacity-90">
              <p className="text-sm font-medium">{activeTask.title}</p>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {selectedTaskId && (
        <TaskDetailPanel
          taskId={selectedTaskId}
          statuses={statuses}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={() => { fetchTasks(); onTaskMutated?.(); }}
        />
      )}
    </>
  );
}

function DroppableColumn({ id, children, dropEnabled = true }: { id: string; children: React.ReactNode; dropEnabled?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !dropEnabled });
  return (
    <div
      ref={setNodeRef}
      className={`flex-1 space-y-2 px-2 pb-2 rounded transition-colors ${isOver && dropEnabled ? "bg-blue-50" : ""}`}
      style={{ minHeight: 40 }}
    >
      {children}
    </div>
  );
}
