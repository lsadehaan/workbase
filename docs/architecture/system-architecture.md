# Workbase -- System Architecture

## Overview

Workbase is a lightweight project management system combining task management (inspired by Linear, ClickUp, Asana) with an integrated knowledgebase (inspired by Notion). It is a monolithic Next.js 15 application with PostgreSQL as the sole data store.

## Design Principles

1. **Speed first** -- Linear proved that perceived performance is a feature. Every interaction must feel instant. Use optimistic updates, React Server Components for zero-JS data fetching, and streaming for progressive loading.
2. **Opinionated defaults, flexible overrides** -- Ship with sensible defaults (statuses, priorities, labels) but allow customization. Don't force configuration upfront.
3. **Keyboard-first** -- Every action reachable via keyboard shortcut. Command palette (Cmd+K) as the primary navigation tool.
4. **Blocks all the way down** -- The knowledgebase uses a Notion-style block editor (Tiptap/ProseMirror). Wiki pages are trees of typed blocks.
5. **One data model** -- Tasks, wiki pages, comments, and activity all live in the same PostgreSQL database. No separate services.

## Core Modules

### 1. Workspace & Auth
- Multi-workspace support
- Auth via NextAuth.js v5 (email/password + OAuth)
- Role-based access: Owner, Admin, Member, Guest

### 2. Projects
- Workspace contains projects
- Projects contain tasks and wiki pages
- Project-level custom statuses, labels, priorities

### 3. Tasks
- Title, description (block editor), status, priority, assignee, labels, due date, estimate
- Subtasks, comments, activity log
- Cycles/sprints with time-boxed iterations
- Views: Kanban, List, Table, Calendar

### 4. Knowledgebase (Wiki)
- Block editor (Tiptap/ProseMirror)
- Page hierarchy (tree structure)
- Full-text search (PostgreSQL tsvector + pg_trgm)
- Version history, inline linking, templates

### 5. Real-time & Search
- SSE for live board updates
- Cmd+K command palette with fuzzy search
- In-app notifications

## Tech Stack

| Choice | Why |
|--------|-----|
| Next.js 15 (App Router) | Full-stack React with RSC, Server Actions, streaming |
| PostgreSQL | Full-text search, JSONB for block storage, pg_trgm for fuzzy search |
| Prisma | Type-safe ORM with migrations |
| NextAuth.js v5 | Built for Next.js, multiple providers |
| Tiptap (ProseMirror) | Extensible block editor, JSON output for JSONB storage |
| Tailwind CSS + shadcn/ui | Utility-first CSS + accessible component primitives |
| TanStack Query | Client-side data fetching with optimistic updates |
| SSE | Simple real-time server-to-client updates |
| Vitest | Fast unit testing |
