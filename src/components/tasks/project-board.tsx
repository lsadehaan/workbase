"use client";

import { Suspense, useCallback, useState } from "react";
import { KanbanBoard } from "./kanban-board";
import { ListView } from "./list-view";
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

interface ProjectBoardProps {
  projectId: string;
  statuses: Status[];
  members: Member[];
  labels: Label[];
  currentUserId: string;
  isAdmin: boolean;
}

export function ProjectBoard({ projectId, statuses, members, labels, currentUserId, isAdmin }: ProjectBoardProps) {
  const [view, setView] = useState<"board" | "list">("board");
  const [showCreate, setShowCreate] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filters, setFilters] = useState<FilterState>({
    statusIds: [],
    assigneeIds: [],
    priorities: [],
    labelIds: [],
    dueDateFilter: "",
  });

  function handleCreated() {
    setShowCreate(false);
    setRefreshKey((k) => k + 1);
  }

  const handleFilterChange = useCallback((f: FilterState) => {
    setFilters(f);
  }, []);

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex rounded-md border">
          <button
            className={`px-3 py-1.5 text-sm ${
              view === "board"
                ? "bg-gray-100 font-medium text-gray-900"
                : "text-gray-500 hover:bg-gray-50"
            }`}
            onClick={() => setView("board")}
          >
            Board
          </button>
          <button
            className={`px-3 py-1.5 text-sm ${
              view === "list"
                ? "bg-gray-100 font-medium text-gray-900"
                : "text-gray-500 hover:bg-gray-50"
            }`}
            onClick={() => setView("list")}
          >
            List
          </button>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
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
      {view === "board" ? (
        <KanbanBoard
          key={`board-${refreshKey}`}
          projectId={projectId}
          statuses={statuses}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          filters={filters}
        />
      ) : (
        <ListView
          key={`list-${refreshKey}`}
          projectId={projectId}
          statuses={statuses}
          members={members}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          filters={filters}
        />
      )}
    </div>
  );
}
