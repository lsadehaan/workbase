"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

interface CycleSummary {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "UPCOMING" | "ACTIVE" | "COMPLETED";
  taskCount: number;
  completedCount: number;
  createdAt: string;
}

interface CycleListProps {
  projectId: string;
  basePath: string;
}

const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  UPCOMING: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-gray-100 text-gray-500",
};

export function CycleList({ projectId, basePath }: CycleListProps) {
  const [cycles, setCycles] = useState<CycleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchCycles = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/cycles`);
    if (res.ok) setCycles(await res.json());
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/projects/${projectId}/cycles`);
      if (cancelled || !res.ok) return;
      setCycles(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate || creating) return;
    setCreating(true);

    const res = await fetch(`/api/projects/${projectId}/cycles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      }),
    });

    if (res.ok) {
      setName("");
      setStartDate("");
      setEndDate("");
      setShowCreate(false);
      await fetchCycles();
    }
    setCreating(false);
  }

  const activeCycles = cycles.filter((c) => c.status === "ACTIVE");
  const upcomingCycles = cycles.filter((c) => c.status === "UPCOMING");
  const completedCycles = cycles.filter((c) => c.status === "COMPLETED");

  if (loading) {
    return <div className="flex h-32 items-center justify-center text-gray-400">Loading cycles...</div>;
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Cycles</h2>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          New Cycle
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="mb-4 rounded-lg border bg-gray-50 p-4">
          <div className="mb-3">
            <label className="mb-1 block text-xs font-medium text-gray-600">Name</label>
            <input
              type="text"
              className="w-full rounded border px-2 py-1.5 text-sm"
              placeholder="Sprint 1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="mb-3 flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-gray-600">Start date</label>
              <input
                type="date"
                className="w-full rounded border px-2 py-1.5 text-sm"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-gray-600">End date</label>
              <input
                type="date"
                className="w-full rounded border px-2 py-1.5 text-sm"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {cycles.length === 0 ? (
        <p className="text-sm text-gray-500">No cycles yet. Create one to start planning sprints.</p>
      ) : (
        <div className="space-y-6">
          {activeCycles.length > 0 && (
            <CycleSection title="Active" cycles={activeCycles} basePath={basePath} />
          )}
          {upcomingCycles.length > 0 && (
            <CycleSection title="Upcoming" cycles={upcomingCycles} basePath={basePath} />
          )}
          {completedCycles.length > 0 && (
            <CycleSection title="Completed" cycles={completedCycles} basePath={basePath} />
          )}
        </div>
      )}
    </div>
  );
}

function CycleSection({ title, cycles, basePath }: { title: string; cycles: CycleSummary[]; basePath: string }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-gray-500">{title}</h3>
      <div className="space-y-2">
        {cycles.map((cycle) => {
          const progress = cycle.taskCount > 0 ? (cycle.completedCount / cycle.taskCount) * 100 : 0;
          const start = new Date(cycle.startDate);
          const end = new Date(cycle.endDate);

          return (
            <Link
              key={cycle.id}
              href={`${basePath}/cycles/${cycle.id}`}
              className="block rounded-lg border p-4 transition hover:border-blue-300 hover:shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900">{cycle.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColors[cycle.status]}`}>
                  {cycle.status.charAt(0) + cycle.status.slice(1).toLowerCase()}
                </span>
              </div>
              <div className="mt-1 text-xs text-gray-500">
                {start.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                {" \u2013 "}
                {end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-gray-100">
                  <div
                    className="h-1.5 rounded-full bg-green-500 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-xs text-gray-500">
                  {cycle.completedCount}/{cycle.taskCount}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
