"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { type JSONContent } from "@tiptap/react";
import { BlockEditor } from "@/components/editor/block-editor";
import { PageTree, type PageNode } from "./page-tree";

interface PageDetail {
  id: string;
  title: string;
  content: JSONContent | null;
  icon: string | null;
  coverUrl: string | null;
  parentId: string | null;
  position: number;
  breadcrumbs: { id: string; title: string; icon: string | null }[];
  createdAt: string;
  updatedAt: string;
}

interface KbWorkspaceProps {
  projectId: string;
  slug: string;
  initialPageId: string | null;
}

export function KbWorkspace({ projectId, slug, initialPageId }: KbWorkspaceProps) {
  const router = useRouter();
  const [pages, setPages] = useState<PageNode[]>([]);
  const [activePage, setActivePage] = useState<PageDetail | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(initialPageId);
  const [loading, setLoading] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "idle">("idle");

  const fetchPages = useCallback(async () => {
    const res = await fetch(`/api/pages?projectId=${projectId}`);
    if (res.ok) {
      setPages(await res.json());
    }
  }, [projectId]);

  const fetchPage = useCallback(async (pageId: string) => {
    const res = await fetch(`/api/pages/${pageId}`);
    if (res.ok) {
      const data: PageDetail = await res.json();
      setActivePage(data);
      setTitleValue(data.title);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/pages?projectId=${projectId}`);
      if (cancelled || !res.ok) return;
      const pageList: PageNode[] = await res.json();
      setPages(pageList);

      if (initialPageId) {
        const pageRes = await fetch(`/api/pages/${initialPageId}`);
        if (!cancelled && pageRes.ok) {
          const data = await pageRes.json();
          setActivePage(data);
          setTitleValue(data.title);
        }
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId, initialPageId]);

  function selectPage(pageId: string) {
    setActivePageId(pageId);
    fetchPage(pageId);
    router.push(`/w/${slug}/kb/${pageId}`, { scroll: false });
  }

  async function createPage(parentId: string | null) {
    const res = await fetch("/api/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Untitled",
        projectId,
        parentId,
      }),
    });
    if (res.ok) {
      const page = await res.json();
      await fetchPages();
      selectPage(page.id);
    }
  }

  async function handleContentUpdate(content: JSONContent) {
    if (!activePageId) return;
    setSaveStatus("saving");
    const res = await fetch(`/api/pages/${activePageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    setSaveStatus(res.ok ? "saved" : "idle");
  }

  async function saveTitle() {
    if (!activePageId || !titleValue.trim()) return;
    if (titleValue.trim() === activePage?.title) {
      setEditingTitle(false);
      return;
    }
    await fetch(`/api/pages/${activePageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: titleValue.trim() }),
    });
    setEditingTitle(false);
    await fetchPages();
    if (activePage) {
      setActivePage({ ...activePage, title: titleValue.trim() });
    }
  }

  async function updateIcon(icon: string | null) {
    if (!activePageId) return;
    await fetch(`/api/pages/${activePageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icon }),
    });
    await fetchPages();
    if (activePage) {
      setActivePage({ ...activePage, icon });
    }
  }

  async function deletePage() {
    if (!activePageId) return;
    await fetch(`/api/pages/${activePageId}`, { method: "DELETE" });
    setActivePage(null);
    setActivePageId(null);
    await fetchPages();
    router.push(`/w/${slug}/kb`, { scroll: false });
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-theme(spacing.16))] md:h-[calc(100vh-theme(spacing.12)-theme(spacing.6))]">
      {/* Page tree sidebar — hidden on mobile */}
      <div className="hidden w-56 shrink-0 border-r bg-gray-50 md:block">
        <PageTree
          pages={pages}
          activePageId={activePageId}
          onSelect={selectPage}
          onCreatePage={createPage}
        />
      </div>

      {/* Editor area */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        {/* Mobile page selector */}
        <div className="border-b px-4 py-2 md:hidden">
          <select
            className="w-full rounded border px-2 py-2 text-sm"
            value={activePageId ?? ""}
            onChange={(e) => {
              if (e.target.value) selectPage(e.target.value);
            }}
          >
            <option value="">Select a page...</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon ?? "📄"} {p.title}
              </option>
            ))}
          </select>
          <button
            onClick={() => createPage(null)}
            className="mt-1 w-full rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + New Page
          </button>
        </div>

        {activePage ? (
          <div className="mx-auto max-w-3xl px-4 py-4 md:px-8 md:py-6">
            {/* Breadcrumbs */}
            {activePage.breadcrumbs.length > 0 && (
              <nav className="mb-4 flex items-center gap-1 text-xs text-gray-400">
                {activePage.breadcrumbs.map((bc, i) => (
                  <span key={bc.id} className="flex items-center gap-1">
                    {i > 0 && <span>/</span>}
                    <button
                      onClick={() => selectPage(bc.id)}
                      className="hover:text-gray-600"
                    >
                      {bc.icon ?? "📄"} {bc.title}
                    </button>
                  </span>
                ))}
                <span>/</span>
              </nav>
            )}

            {/* Page header */}
            <div className="mb-6">
              {/* Icon picker */}
              <div className="mb-2">
                <button
                  onClick={() => {
                    const icon = window.prompt(
                      "Enter an emoji for this page:",
                      activePage.icon ?? "",
                    );
                    if (icon !== null) {
                      updateIcon(icon || null);
                    }
                  }}
                  className="rounded p-1 text-3xl hover:bg-gray-100"
                  title="Change icon"
                >
                  {activePage.icon ?? "📄"}
                </button>
              </div>

              {/* Title */}
              {editingTitle ? (
                <input
                  className="w-full text-3xl font-bold focus:outline-none"
                  value={titleValue}
                  onChange={(e) => setTitleValue(e.target.value)}
                  onBlur={saveTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveTitle();
                    if (e.key === "Escape") {
                      setTitleValue(activePage.title);
                      setEditingTitle(false);
                    }
                  }}
                  autoFocus
                />
              ) : (
                <h1
                  className="cursor-text text-3xl font-bold hover:text-gray-600"
                  onClick={() => setEditingTitle(true)}
                >
                  {activePage.title}
                </h1>
              )}

              {/* Meta */}
              <div className="mt-2 flex items-center gap-3 text-xs text-gray-400">
                {saveStatus === "saving" && <span>Saving...</span>}
                {saveStatus === "saved" && <span>Saved</span>}
                <button
                  onClick={deletePage}
                  className="text-gray-400 hover:text-red-500"
                >
                  Delete page
                </button>
              </div>
            </div>

            {/* Editor */}
            <BlockEditor
              key={activePage.id}
              content={activePage.content}
              onUpdate={handleContentUpdate}
            />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-gray-400">
            <div className="text-center">
              <p className="mb-2">Select a page or create one</p>
              <button
                onClick={() => createPage(null)}
                className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                New Page
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
