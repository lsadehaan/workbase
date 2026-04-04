"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface TaskResult {
  id: string;
  title: string;
  status: { id: string; name: string; color: string };
  project: { id: string; name: string };
  priority: string;
}

interface PageResult {
  id: string;
  title: string;
  icon: string | null;
  project: { id: string; name: string };
}

interface QuickAction {
  id: string;
  label: string;
  href: string;
}

interface CommandPaletteProps {
  workspaceId: string;
  slug: string;
  projects: { id: string; name: string }[];
}

export function CommandPalette({
  workspaceId,
  slug,
  projects,
}: CommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [tasks, setTasks] = useState<TaskResult[]>([]);
  const [pages, setPages] = useState<PageResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Build quick actions
  const quickActions: QuickAction[] = [
    ...projects.map((p) => ({
      id: `project-${p.id}`,
      label: `Go to ${p.name}`,
      href: `/w/${slug}/projects/${p.id}`,
    })),
    { id: "kb", label: "Go to Knowledgebase", href: `/w/${slug}/kb` },
    { id: "activity", label: "Go to Activity", href: `/w/${slug}/activity` },
  ];

  // Keyboard shortcut to open
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setQuery("");
      setTasks([]);
      setPages([]);
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Search on query change
  const search = useCallback(
    async (term: string) => {
      if (!term.trim()) {
        setTasks([]);
        setPages([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(term)}&workspaceId=${workspaceId}`,
      );
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks);
        setPages(data.pages);
      }
      setLoading(false);
    },
    [workspaceId],
  );

  function handleQueryChange(value: string) {
    setQuery(value);
    setSelectedIndex(0);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(value), 150);
  }

  // Build flat result list for keyboard navigation
  const allResults: { type: string; id: string; label: string; href: string; meta?: string }[] = [];

  if (query.trim()) {
    for (const task of tasks) {
      allResults.push({
        type: "task",
        id: task.id,
        label: task.title,
        href: `/w/${slug}/projects/${task.project.id}`,
        meta: `${task.status.name} · ${task.project.name}`,
      });
    }
    for (const page of pages) {
      allResults.push({
        type: "page",
        id: page.id,
        label: `${page.icon ?? "📄"} ${page.title}`,
        href: `/w/${slug}/kb/${page.id}`,
        meta: page.project.name,
      });
    }
  }

  // Show quick actions when no query
  const filteredActions = query.trim()
    ? quickActions.filter((a) =>
        a.label.toLowerCase().includes(query.toLowerCase()),
      )
    : quickActions;

  for (const action of filteredActions) {
    allResults.push({
      type: "action",
      id: action.id,
      label: action.label,
      href: action.href,
    });
  }

  function navigate(index: number) {
    const result = allResults[index];
    if (!result) return;
    setOpen(false);
    router.push(result.href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, allResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      navigate(selectedIndex);
    }
  }

  if (!open) return null;

  let resultIndex = 0;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/40"
        onClick={() => setOpen(false)}
        aria-hidden
      />

      {/* Palette */}
      <div className="fixed inset-x-0 top-[15%] z-50 mx-auto w-full max-w-lg rounded-xl border bg-white shadow-2xl sm:top-[20%]">
        {/* Search input */}
        <div className="flex items-center border-b px-4">
          <span className="mr-2 text-gray-400">⌘</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search tasks, pages, or type a command..."
            className="flex-1 py-3 text-sm focus:outline-none"
          />
          {loading && (
            <span className="text-xs text-gray-400">Searching...</span>
          )}
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2">
          {/* Tasks */}
          {query.trim() && tasks.length > 0 && (
            <div className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase text-gray-400">
                Tasks
              </p>
              {tasks.map((task) => {
                const idx = resultIndex++;
                return (
                  <button
                    key={task.id}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                      idx === selectedIndex
                        ? "bg-blue-50 text-blue-700"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    onClick={() => navigate(idx)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: task.status.color }}
                    />
                    <span className="min-w-0 truncate">{task.title}</span>
                    <span className="ml-auto shrink-0 text-xs text-gray-400">
                      {task.status.name} · {task.project.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Pages */}
          {query.trim() && pages.length > 0 && (
            <div className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase text-gray-400">
                Pages
              </p>
              {pages.map((page) => {
                const idx = resultIndex++;
                return (
                  <button
                    key={page.id}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                      idx === selectedIndex
                        ? "bg-blue-50 text-blue-700"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    onClick={() => navigate(idx)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                  >
                    <span className="shrink-0">{page.icon ?? "📄"}</span>
                    <span className="min-w-0 truncate">{page.title}</span>
                    <span className="ml-auto shrink-0 text-xs text-gray-400">
                      {page.project.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Actions */}
          {filteredActions.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[10px] font-semibold uppercase text-gray-400">
                {query.trim() ? "Actions" : "Quick Actions"}
              </p>
              {filteredActions.map((action) => {
                const idx = resultIndex++;
                return (
                  <button
                    key={action.id}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                      idx === selectedIndex
                        ? "bg-blue-50 text-blue-700"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    onClick={() => navigate(idx)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                  >
                    <span className="text-gray-400">→</span>
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* No results */}
          {query.trim() &&
            !loading &&
            tasks.length === 0 &&
            pages.length === 0 &&
            filteredActions.length === 0 && (
              <p className="px-2 py-4 text-center text-sm text-gray-400">
                No results found
              </p>
            )}
        </div>

        {/* Footer */}
        <div className="border-t px-4 py-2 text-[10px] text-gray-400">
          <span className="mr-3">↑↓ Navigate</span>
          <span className="mr-3">↵ Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </>
  );
}
