"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export interface TaskItem {
  id: string;
  title: string;
  priority: string;
  position: number;
  dueDate: string | null;
  cycleId: string | null;
  status: { id: string; name: string; color: string };
  assignee: { id: string; name: string | null; email: string; avatarUrl: string | null } | null;
  labels: { id: string; name: string; color: string }[];
  subtaskCount: number;
  subtaskCompletedCount: number;
  commentCount: number;
  createdAt: string;
}

const priorityConfig: Record<string, { label: string; color: string }> = {
  URGENT: { label: "Urgent", color: "text-red-600" },
  HIGH: { label: "High", color: "text-orange-500" },
  MEDIUM: { label: "Medium", color: "text-yellow-500" },
  LOW: { label: "Low", color: "text-blue-400" },
  NONE: { label: "", color: "" },
};

interface TaskCardProps {
  task: TaskItem;
  onClick: (task: TaskItem) => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = priorityConfig[task.priority] ?? priorityConfig.NONE;
  const isOverdue =
    task.dueDate && new Date(task.dueDate) < new Date() && task.status.name !== "Done";

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`cursor-grab rounded-lg border bg-white p-3 shadow-sm transition hover:shadow-md ${
        isDragging ? "opacity-50" : ""
      }`}
      onClick={(e) => {
        e.stopPropagation();
        onClick(task);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(task);
        }
      }}
    >
      {/* Labels */}
      {task.labels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <span
              key={label.id}
              className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
              style={{ backgroundColor: label.color }}
            >
              {label.name}
            </span>
          ))}
        </div>
      )}

      {/* Title */}
      <p className="text-sm font-medium text-gray-900 line-clamp-2">
        {task.title}
      </p>

      {/* Meta row */}
      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
        {priority.label && (
          <span className={`font-medium ${priority.color}`}>
            {priority.label}
          </span>
        )}
        {task.dueDate && (
          <span className={isOverdue ? "font-medium text-red-500" : ""}>
            {new Date(task.dueDate).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        )}
        {task.subtaskCount > 0 && <span>{task.subtaskCompletedCount}/{task.subtaskCount}</span>}
        {task.commentCount > 0 && <span>{task.commentCount} comments</span>}
      </div>

      {/* Assignee */}
      {task.assignee && (
        <div className="mt-2 flex items-center gap-1.5">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-medium text-blue-700">
            {(task.assignee.name ?? task.assignee.email)[0].toUpperCase()}
          </div>
          <span className="text-xs text-gray-500">
            {task.assignee.name ?? task.assignee.email}
          </span>
        </div>
      )}
    </div>
  );
}
