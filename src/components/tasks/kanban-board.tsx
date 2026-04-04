"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { TaskCard, type TaskItem } from "./task-card";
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

interface KanbanBoardProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  currentUserId: string;
  isAdmin: boolean;
  filters?: FilterState;
}

export function KanbanBoard({ projectId, statuses, members, currentUserId, isAdmin, filters }: KanbanBoardProps) {
  const [tasksByStatus, setTasksByStatus] = useState<Record<string, TaskItem[]>>({});
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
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

  const fetchTasks = useCallback(async () => {
    const res = await fetch(`/api/tasks?projectId=${projectId}`);
    if (!res.ok) return;
    const tasks: TaskItem[] = await res.json();

    const grouped: Record<string, TaskItem[]> = {};
    for (const status of statuses) {
      grouped[status.id] = [];
    }
    for (const task of applyFilters(tasks)) {
      if (grouped[task.status.id]) {
        grouped[task.status.id].push(task);
      }
    }
    setTasksByStatus(grouped);
    setLoading(false);
  }, [projectId, statuses, applyFilters]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tasks?projectId=${projectId}`);
      if (cancelled || !res.ok) return;
      const tasks: TaskItem[] = await res.json();
      const grouped: Record<string, TaskItem[]> = {};
      for (const status of statuses) {
        grouped[status.id] = [];
      }
      for (const task of applyFilters(tasks)) {
        if (grouped[task.status.id]) {
          grouped[task.status.id].push(task);
        }
      }
      setTasksByStatus(grouped);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId, statuses, applyFilters]);

  function handleDragStart(event: DragStartEvent) {
    const taskId = event.active.id as string;
    for (const tasks of Object.values(tasksByStatus)) {
      const found = tasks.find((t) => t.id === taskId);
      if (found) {
        setActiveTask(found);
        break;
      }
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find source column
    let sourceStatusId: string | null = null;
    for (const [statusId, tasks] of Object.entries(tasksByStatus)) {
      if (tasks.some((t) => t.id === activeId)) {
        sourceStatusId = statusId;
        break;
      }
    }
    if (!sourceStatusId) return;

    // Determine destination: either another task's column or a column itself
    let destStatusId: string | null = null;
    for (const [statusId, tasks] of Object.entries(tasksByStatus)) {
      if (statusId === overId || tasks.some((t) => t.id === overId)) {
        destStatusId = statusId;
        break;
      }
    }
    if (!destStatusId || sourceStatusId === destStatusId) return;

    // Move task between columns optimistically
    setTasksByStatus((prev) => {
      const sourceTasks = [...(prev[sourceStatusId] ?? [])];
      const destTasks = [...(prev[destStatusId] ?? [])];
      const taskIndex = sourceTasks.findIndex((t) => t.id === activeId);
      if (taskIndex === -1) return prev;

      const [task] = sourceTasks.splice(taskIndex, 1);
      const overIndex = destTasks.findIndex((t) => t.id === overId);
      if (overIndex >= 0) {
        destTasks.splice(overIndex, 0, task);
      } else {
        destTasks.push(task);
      }

      return {
        ...prev,
        [sourceStatusId]: sourceTasks,
        [destStatusId]: destTasks,
      };
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null);

    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find which column the task ended up in
    let finalStatusId: string | null = null;
    let finalIndex = 0;
    for (const [statusId, tasks] of Object.entries(tasksByStatus)) {
      const idx = tasks.findIndex((t) => t.id === activeId);
      if (idx !== -1) {
        finalStatusId = statusId;
        finalIndex = idx;
        break;
      }
    }

    if (!finalStatusId) return;

    // Reorder within column if same column
    if (activeId !== overId) {
      setTasksByStatus((prev) => {
        const tasks = [...(prev[finalStatusId] ?? [])];
        const oldIndex = tasks.findIndex((t) => t.id === activeId);
        const newIndex = tasks.findIndex((t) => t.id === overId);
        if (oldIndex === -1 || newIndex === -1) return prev;

        const [moved] = tasks.splice(oldIndex, 1);
        tasks.splice(newIndex, 0, moved);
        return { ...prev, [finalStatusId]: tasks };
      });
    }

    // Persist: update status and position, refetch on failure
    const res = await fetch(`/api/tasks/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        statusId: finalStatusId,
        position: finalIndex,
      }),
    });
    if (!res.ok) {
      await fetchTasks();
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        Loading tasks...
      </div>
    );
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
          {statuses
            .filter((s) => !filters?.statusIds.length || filters.statusIds.includes(s.id))
            .map((status) => {
            const tasks = tasksByStatus[status.id] ?? [];
            return (
              <div
                key={status.id}
                className="flex w-72 shrink-0 flex-col rounded-lg bg-gray-50"
              >
                {/* Column header */}
                <div className="flex items-center gap-2 px-3 py-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: status.color }}
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {status.name}
                  </span>
                  <span className="text-xs text-gray-400">{tasks.length}</span>
                </div>

                {/* Tasks */}
                <SortableContext
                  items={tasks.map((t) => t.id)}
                  strategy={verticalListSortingStrategy}
                  id={status.id}
                >
                  <div className="flex-1 space-y-2 px-2 pb-2" style={{ minHeight: 60 }}>
                    {tasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onClick={(t) => setSelectedTaskId(t.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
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
          onUpdated={fetchTasks}
        />
      )}
    </>
  );
}
