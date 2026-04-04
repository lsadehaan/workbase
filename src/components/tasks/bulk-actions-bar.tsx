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

interface Label {
  id: string;
  name: string;
  color: string;
}

const PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"] as const;

interface BulkActionsBarProps {
  count: number;
  taskIds: string[];
  statuses: Status[];
  members: Member[];
  labels: Label[];
  onDone: () => void;
  onClear: () => void;
}

export function BulkActionsBar({ count, taskIds, statuses, members, labels, onDone, onClear }: BulkActionsBarProps) {
  const [applying, setApplying] = useState(false);

  async function applyBulk(body: Record<string, unknown>) {
    setApplying(true);
    const res = await fetch("/api/tasks/bulk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskIds, ...body }),
    });
    setApplying(false);
    if (res.ok) onDone();
  }

  async function bulkDelete() {
    if (!confirm(`Delete ${count} task${count > 1 ? "s" : ""}?`)) return;
    setApplying(true);
    const res = await fetch("/api/tasks/bulk", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskIds }),
    });
    setApplying(false);
    if (res.ok || res.status === 204) onDone();
  }

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
      <span className="text-sm font-medium text-blue-700">
        {count} selected
      </span>

      <select
        className="rounded border px-2 py-1 text-xs"
        defaultValue=""
        onChange={(e) => {
          if (e.target.value) applyBulk({ statusId: e.target.value });
          e.target.value = "";
        }}
        disabled={applying}
      >
        <option value="" disabled>Status...</option>
        {statuses.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      <select
        className="rounded border px-2 py-1 text-xs"
        defaultValue=""
        onChange={(e) => {
          if (e.target.value) applyBulk({ priority: e.target.value });
          e.target.value = "";
        }}
        disabled={applying}
      >
        <option value="" disabled>Priority...</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>
        ))}
      </select>

      <select
        className="rounded border px-2 py-1 text-xs"
        defaultValue=""
        onChange={(e) => {
          applyBulk({ assigneeId: e.target.value || null });
          e.target.value = "";
        }}
        disabled={applying}
      >
        <option value="" disabled>Assignee...</option>
        <option value="">Unassign</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>{m.name ?? m.email}</option>
        ))}
      </select>

      {labels.length > 0 && (
        <select
          className="rounded border px-2 py-1 text-xs"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) applyBulk({ labelIds: [e.target.value] });
            e.target.value = "";
          }}
          disabled={applying}
        >
          <option value="" disabled>Set label...</option>
          {labels.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      )}

      <button
        onClick={bulkDelete}
        className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
        disabled={applying}
      >
        Delete
      </button>

      <button
        onClick={onClear}
        className="ml-auto rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
      >
        Clear
      </button>
    </div>
  );
}
