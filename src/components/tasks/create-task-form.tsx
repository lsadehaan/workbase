"use client";

import { useState } from "react";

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

interface CreateTaskFormProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  defaultStatusId?: string;
  onCreated: () => void;
  onCancel: () => void;
}

export function CreateTaskForm({
  projectId,
  statuses,
  members,
  defaultStatusId,
  onCreated,
  onCancel,
}: CreateTaskFormProps) {
  const [title, setTitle] = useState("");
  const [statusId, setStatusId] = useState(defaultStatusId ?? statuses[0]?.id ?? "");
  const [priority, setPriority] = useState("NONE");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    setError("");

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        projectId,
        statusId,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      }),
    });

    if (res.ok) {
      onCreated();
    } else {
      const data = await res.json();
      setError(data.error ?? "Failed to create task");
    }
    setSubmitting(false);
  }

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          placeholder="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
          autoFocus
        />

        <div className="flex flex-wrap gap-3">
          <select
            className="rounded border px-2 py-2 text-sm md:py-1.5"
            value={statusId}
            onChange={(e) => setStatusId(e.target.value)}
          >
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            className="rounded border px-2 py-2 text-sm md:py-1.5"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="NONE">No priority</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <select
            className="rounded border px-2 py-2 text-sm md:py-1.5"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name ?? m.email}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="rounded border px-2 py-2 text-sm md:py-1.5"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={submitting || !title.trim()}
            className="rounded bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create Task"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
