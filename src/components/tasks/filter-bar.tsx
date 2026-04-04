"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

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

export interface FilterState {
  statusIds: string[];
  assigneeIds: string[];
  priorities: string[];
  labelIds: string[];
  dueDateFilter: string;
}

interface FilterBarProps {
  statuses: Status[];
  members: Member[];
  labels: Label[];
  onFilterChange: (filters: FilterState) => void;
}

const PRIORITY_OPTIONS = [
  { value: "URGENT", label: "Urgent" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
  { value: "NONE", label: "None" },
];

const DUE_DATE_OPTIONS = [
  { value: "", label: "Any date" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "this_week", label: "This week" },
];

export function FilterBar({
  statuses,
  members,
  labels,
  onFilterChange,
}: FilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<FilterState>(() => ({
    statusIds: searchParams.getAll("status"),
    assigneeIds: searchParams.getAll("assignee"),
    priorities: searchParams.getAll("priority"),
    labelIds: searchParams.getAll("label"),
    dueDateFilter: searchParams.get("due") ?? "",
  }));

  const syncToUrl = useCallback(
    (f: FilterState) => {
      const params = new URLSearchParams();
      for (const s of f.statusIds) params.append("status", s);
      for (const a of f.assigneeIds) params.append("assignee", a);
      for (const p of f.priorities) params.append("priority", p);
      for (const l of f.labelIds) params.append("label", l);
      if (f.dueDateFilter) params.set("due", f.dueDateFilter);
      const qs = params.toString();
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    },
    [router],
  );

  useEffect(() => {
    onFilterChange(filters);
  }, [filters, onFilterChange]);

  function updateFilter(key: keyof FilterState, value: string[] | string) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      syncToUrl(next);
      return next;
    });
  }

  function toggleMulti(key: "statusIds" | "assigneeIds" | "priorities" | "labelIds", value: string) {
    setFilters((prev) => {
      const arr = prev[key];
      const next = arr.includes(value)
        ? arr.filter((v) => v !== value)
        : [...arr, value];
      const updated = { ...prev, [key]: next };
      syncToUrl(updated);
      return updated;
    });
  }

  function clearAll() {
    const empty: FilterState = {
      statusIds: [],
      assigneeIds: [],
      priorities: [],
      labelIds: [],
      dueDateFilter: "",
    };
    setFilters(empty);
    syncToUrl(empty);
  }

  const hasActiveFilters =
    filters.statusIds.length > 0 ||
    filters.assigneeIds.length > 0 ||
    filters.priorities.length > 0 ||
    filters.labelIds.length > 0 ||
    filters.dueDateFilter !== "";

  return (
    <div className="mb-4">
      {/* Filter dropdowns */}
      <div className="flex flex-wrap gap-2">
        {/* Status */}
        <MultiSelectDropdown
          label="Status"
          options={statuses.map((s) => ({ value: s.id, label: s.name }))}
          selected={filters.statusIds}
          onToggle={(v) => toggleMulti("statusIds", v)}
        />

        {/* Assignee */}
        <MultiSelectDropdown
          label="Assignee"
          options={members.map((m) => ({
            value: m.id,
            label: m.name ?? m.email,
          }))}
          selected={filters.assigneeIds}
          onToggle={(v) => toggleMulti("assigneeIds", v)}
        />

        {/* Priority */}
        <MultiSelectDropdown
          label="Priority"
          options={PRIORITY_OPTIONS}
          selected={filters.priorities}
          onToggle={(v) => toggleMulti("priorities", v)}
        />

        {/* Label */}
        {labels.length > 0 && (
          <MultiSelectDropdown
            label="Label"
            options={labels.map((l) => ({ value: l.id, label: l.name }))}
            selected={filters.labelIds}
            onToggle={(v) => toggleMulti("labelIds", v)}
          />
        )}

        {/* Due date */}
        <select
          className="rounded border px-2 py-1 text-xs"
          value={filters.dueDateFilter}
          onChange={(e) => updateFilter("dueDateFilter", e.target.value)}
        >
          {DUE_DATE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Clear */}
        {hasActiveFilters && (
          <button
            onClick={clearAll}
            className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="mt-2 flex flex-wrap gap-1">
          {filters.statusIds.map((id) => {
            const s = statuses.find((x) => x.id === id);
            return s ? (
              <Chip
                key={`s-${id}`}
                label={s.name}
                onRemove={() => toggleMulti("statusIds", id)}
              />
            ) : null;
          })}
          {filters.assigneeIds.map((id) => {
            const m = members.find((x) => x.id === id);
            return m ? (
              <Chip
                key={`a-${id}`}
                label={m.name ?? m.email}
                onRemove={() => toggleMulti("assigneeIds", id)}
              />
            ) : null;
          })}
          {filters.priorities.map((p) => (
            <Chip
              key={`p-${p}`}
              label={p.charAt(0) + p.slice(1).toLowerCase()}
              onRemove={() => toggleMulti("priorities", p)}
            />
          ))}
          {filters.labelIds.map((id) => {
            const l = labels.find((x) => x.id === id);
            return l ? (
              <Chip
                key={`l-${id}`}
                label={l.name}
                onRemove={() => toggleMulti("labelIds", id)}
              />
            ) : null;
          })}
          {filters.dueDateFilter && (
            <Chip
              label={DUE_DATE_OPTIONS.find((o) => o.value === filters.dueDateFilter)?.label ?? filters.dueDateFilter}
              onRemove={() => updateFilter("dueDateFilter", "")}
            />
          )}
        </div>
      )}
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
      {label}
      <button onClick={onRemove} className="hover:text-blue-900">
        ×
      </button>
    </span>
  );
}

function MultiSelectDropdown({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`rounded border px-2 py-1 text-xs ${
          selected.length > 0
            ? "border-blue-300 bg-blue-50 text-blue-700"
            : "text-gray-600"
        }`}
      >
        {label}
        {selected.length > 0 && ` (${selected.length})`}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute left-0 top-full z-20 mt-1 w-48 rounded-md border bg-white py-1 shadow-lg">
            {options.map((opt) => (
              <button
                key={opt.value}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-gray-50"
                onClick={() => onToggle(opt.value)}
              >
                <span
                  className={`flex h-3.5 w-3.5 items-center justify-center rounded border text-[8px] ${
                    selected.includes(opt.value)
                      ? "border-blue-500 bg-blue-500 text-white"
                      : "border-gray-300"
                  }`}
                >
                  {selected.includes(opt.value) && "✓"}
                </span>
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
