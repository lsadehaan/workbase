"use client";

import { Suspense, useCallback, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { KanbanBoard } from "./kanban-board";
import { ListView } from "./list-view";
import { TableView } from "./table-view";
import { CreateTaskForm } from "./create-task-form";
import { FilterBar, type FilterState } from "./filter-bar";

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

interface ProjectBoardProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  labels: Label[];
  cycles?: CycleSummary[];
  currentUserId: string;
  isAdmin: boolean;
}

type ViewMode = "board" | "list" | "table";
type GroupBy = "status" | "priority" | "assignee" | "label" | "none";

const VIEW_MODES: ViewMode[] = ["board", "list", "table"];

function useViewPreference(projectId: string): [ViewMode, (v: ViewMode) => void] {
  const listenersRef = useRef(new Set<() => void>());

  const subscribe = useCallback((cb: () => void) => {
    listenersRef.current.add(cb);
    return () => { listenersRef.current.delete(cb); };
  }, []);

  const getSnapshot = useCallback(
    () => {
      const v = localStorage.getItem(`workbase:view:${projectId}`);
      return v && VIEW_MODES.includes(v as ViewMode) ? (v as ViewMode) : "board";
    },
    [projectId],
  );

  const view = useSyncExternalStore(subscribe, getSnapshot, () => "board" as ViewMode);

  const setView = useCallback(
    (next: ViewMode) => {
      localStorage.setItem(`workbase:view:${projectId}`, next);
      listenersRef.current.forEach((l) => l());
    },
    [projectId],
  );

  return [view, setView];
}

export function ProjectBoard({ projectId, statuses, members, labels, cycles, currentUserId, isAdmin }: ProjectBoardProps) {
  const router = useRouter();
  const [view, setView] = useViewPreference(projectId);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [groupBy, setGroupBy] = useState<GroupBy>("status");
  const [cycleFilter, setCycleFilter] = useState<string>("");
  const [filters, setFilters] = useState<FilterState>({
    statusIds: [],
    assigneeIds: [],
    priorities: [],
    labelIds: [],
    dueDateFilter: "",
  });

  const refreshServerData = useCallback(() => {
    router.refresh();
  }, [router]);

  function handleCreated() {
    setShowCreate(false);
    setRefreshKey((k) => k + 1);
    refreshServerData();
  }

  const handleFilterChange = useCallback((f: FilterState) => {
    setFilters(f);
  }, []);

  const VIEW_TABS: { id: ViewMode; label: string }[] = [
    { id: "board", label: "Board" },
    { id: "list", label: "List" },
    { id: "table", label: "Table" },
  ];

  const activeCycle = cycles?.find((c) => c.status === "ACTIVE");

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-md border">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              className={`px-3 py-2 text-sm ${
                view === tab.id
                  ? "bg-gray-100 font-medium text-gray-900"
                  : "text-gray-500 hover:bg-gray-50"
              }`}
              onClick={() => setView(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {view !== "table" && (
          <select
            className="rounded border px-2 py-1.5 text-sm text-gray-600"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupBy)}
          >
            {view === "list" && <option value="none">No grouping</option>}
            <option value="status">Group by Status</option>
            <option value="priority">Group by Priority</option>
            <option value="assignee">Group by Assignee</option>
            <option value="label">Group by Label</option>
          </select>
        )}

        {/* Cycle filter */}
        {cycles && cycles.length > 0 && (
          <select
            className="rounded border px-2 py-1.5 text-sm text-gray-600"
            value={cycleFilter}
            onChange={(e) => {
              setCycleFilter(e.target.value);
              setRefreshKey((k) => k + 1);
            }}
          >
            <option value="">All tasks</option>
            {activeCycle && (
              <option value={activeCycle.id}>
                {activeCycle.name} (Active)
              </option>
            )}
            {cycles.filter((c) => c.status === "UPCOMING").map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (Upcoming)
              </option>
            ))}
          </select>
        )}

        <button
          onClick={() => setShowCreate(true)}
          className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          New Task
        </button>
      </div>

      {/* Filter bar */}
      <Suspense>
        <FilterBar
          statuses={statuses}
          members={members}
          labels={labels}
          onFilterChange={handleFilterChange}
        />
      </Suspense>

      {/* Create form */}
      {showCreate && (
        <div className="mb-4">
          <CreateTaskForm
            projectId={projectId}
            statuses={statuses}
            members={members}
            onCreated={handleCreated}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {/* View */}
      {view === "board" && (
        <KanbanBoard
          key={`board-${refreshKey}-${groupBy}`}
          projectId={projectId}
          statuses={statuses}
          members={members}
          labels={labels}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          filters={filters}
          groupBy={groupBy === "none" ? "status" : groupBy}
          cycleId={cycleFilter || undefined}
          onTaskMutated={refreshServerData}
        />
      )}
      {view === "list" && (
        <ListView
          key={`list-${refreshKey}-${groupBy}`}
          projectId={projectId}
          statuses={statuses}
          members={members}
          labels={labels}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          filters={filters}
          groupBy={groupBy === "none" ? "none" : groupBy}
          cycles={cycles}
          cycleId={cycleFilter || undefined}
          onTaskMutated={refreshServerData}
        />
      )}
      {view === "table" && (
        <TableView
          key={`table-${refreshKey}`}
          projectId={projectId}
          statuses={statuses}
          members={members}
          labels={labels}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          filters={filters}
          cycles={cycles}
          cycleId={cycleFilter || undefined}
          onTaskMutated={refreshServerData}
        />
      )}
    </div>
  );
}
