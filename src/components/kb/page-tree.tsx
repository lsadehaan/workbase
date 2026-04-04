"use client";

import { useState } from "react";

export interface PageNode {
  id: string;
  title: string;
  icon: string | null;
  parentId: string | null;
  position: number;
}

interface PageTreeProps {
  pages: PageNode[];
  activePageId: string | null;
  onSelect: (pageId: string) => void;
  onCreatePage: (parentId: string | null) => void;
}

export function PageTree({
  pages,
  activePageId,
  onSelect,
  onCreatePage,
}: PageTreeProps) {
  // Build tree structure
  const rootPages = pages
    .filter((p) => !p.parentId)
    .sort((a, b) => a.position - b.position);

  const childMap = new Map<string, PageNode[]>();
  for (const page of pages) {
    if (page.parentId) {
      const children = childMap.get(page.parentId) ?? [];
      children.push(page);
      childMap.set(page.parentId, children);
    }
  }
  // Sort children
  for (const [key, children] of childMap) {
    childMap.set(
      key,
      children.sort((a, b) => a.position - b.position),
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs font-medium text-gray-500">Pages</span>
        <button
          onClick={() => onCreatePage(null)}
          className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          title="New page"
        >
          <span className="text-sm">+</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-1">
        {rootPages.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-gray-400">
            No pages yet
          </p>
        ) : (
          <ul className="space-y-0.5">
            {rootPages.map((page) => (
              <TreeItem
                key={page.id}
                page={page}
                childMap={childMap}
                activePageId={activePageId}
                depth={0}
                onSelect={onSelect}
                onCreatePage={onCreatePage}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TreeItem({
  page,
  childMap,
  activePageId,
  depth,
  onSelect,
  onCreatePage,
}: {
  page: PageNode;
  childMap: Map<string, PageNode[]>;
  activePageId: string | null;
  depth: number;
  onSelect: (pageId: string) => void;
  onCreatePage: (parentId: string | null) => void;
}) {
  const children = childMap.get(page.id) ?? [];
  const [expanded, setExpanded] = useState(true);
  const isActive = page.id === activePageId;

  return (
    <li>
      <div
        className={`group flex items-center gap-1 rounded px-2 py-1 text-sm cursor-pointer ${
          isActive
            ? "bg-blue-50 text-blue-700"
            : "text-gray-700 hover:bg-gray-100"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelect(page.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSelect(page.id);
        }}
      >
        {/* Expand/collapse */}
        {children.length > 0 ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="flex h-4 w-4 shrink-0 items-center justify-center text-xs text-gray-400"
          >
            {expanded ? "▾" : "▸"}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        {/* Icon */}
        <span className="shrink-0 text-sm">
          {page.icon ?? "📄"}
        </span>

        {/* Title */}
        <span className="min-w-0 truncate">{page.title}</span>

        {/* Add child */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCreatePage(page.id);
          }}
          className="ml-auto hidden shrink-0 rounded p-0.5 text-xs text-gray-400 hover:bg-gray-200 hover:text-gray-600 group-hover:block"
          title="Add subpage"
        >
          +
        </button>
      </div>

      {/* Children */}
      {expanded && children.length > 0 && (
        <ul className="space-y-0.5">
          {children.map((child) => (
            <TreeItem
              key={child.id}
              page={child}
              childMap={childMap}
              activePageId={activePageId}
              depth={depth + 1}
              onSelect={onSelect}
              onCreatePage={onCreatePage}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
