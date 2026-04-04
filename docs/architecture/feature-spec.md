# Workbase -- Feature Specification

## Research Summary

This specification is informed by analysis of the leading project management and knowledge management tools in 2026:

### Tools Analyzed

| Tool | Strengths Borrowed |
|------|-------------------|
| **Linear** | Speed-first design, keyboard shortcuts, command palette (Cmd+K), cycles/sprints, opinionated defaults, clean minimal UI |
| **ClickUp** | Multiple views (kanban, list, table, calendar, Gantt), deep task hierarchy (workspace > project > list > task > subtask), custom fields, automations, native time tracking |
| **Asana** | Task clarity, timeline view, portfolio-level overview, goal tracking, workload management |
| **Notion** | Block-based editor, wiki/knowledgebase, page hierarchy, templates, inline databases, @mentions, verification status for wiki pages |
| **Plane.so** | Open-source architecture, integrated wiki alongside tasks, cycles, modules for grouping, self-hostable |
| **Monday.com** | Visual simplicity, dashboard widgets, formula columns |

### Design Decisions

1. **Linear's speed + Notion's blocks** -- The core identity. Every interaction feels instant (optimistic updates, streaming). The editor is block-based throughout (task descriptions AND wiki pages use the same Tiptap editor).

2. **ClickUp's views without ClickUp's complexity** -- Ship with 4 views (kanban, list, table, calendar). No Gantt chart in v1 (rarely used by small teams). Views are just different renderings of the same filtered data.

3. **Linear's opinionated workflow** -- Default statuses (Backlog, Todo, In Progress, In Review, Done, Cancelled) and priorities (Urgent, High, Medium, Low, None) ship out of the box. Customizable but you don't HAVE to customize.

4. **Notion's block editor, simplified** -- Full block editor for wiki pages. Task descriptions get the same editor. But no inline databases (too complex for v1). Focus on: text, headings, lists, code, images, tables, callouts, toggles.

5. **Plane's integrated wiki** -- Wiki lives alongside tasks in the same project, not in a separate tool. Tasks can link to wiki pages and vice versa.

---

## Feature Breakdown (by Issue)

### Phase 1: Foundation (Issues #1-#4)

#### Issue #1: Project scaffolding and database schema
- Next.js 15 project init with App Router
- PostgreSQL + Drizzle ORM setup
- Core database schema (workspaces, users, projects, tasks, labels, statuses, wiki_pages, comments, activity_logs, notifications, cycles, views)
- Docker Compose for local dev (app + PostgreSQL)
- ESLint, Prettier, Vitest, Playwright config
- CI pipeline (lint, typecheck, test)

#### Issue #2: Authentication system
- Auth.js v5 integration
- Email/password registration and login
- OAuth providers (GitHub, Google)
- Session management (JWT + database sessions)
- Protected route middleware
- User profile page (name, avatar, email)

#### Issue #3: Workspace and project CRUD
- Create/edit/archive workspaces
- Invite members to workspace (email invite flow)
- Role management (Owner, Admin, Member, Guest)
- Create/edit/archive projects within a workspace
- Project settings: name, description, icon, color, lead
- Sidebar navigation: workspace switcher, project list

#### Issue #4: Core UI layout and navigation
- Dashboard layout with collapsible sidebar
- Top bar with breadcrumbs and global search trigger
- Command palette (Cmd+K) -- search tasks, pages, projects, navigate anywhere
- Responsive design: sidebar collapses to bottom nav on mobile
- Dark mode / light mode toggle
- Keyboard shortcut system (global shortcuts map)

### Phase 2: Task Management (Issues #5-#8)

#### Issue #5: Task CRUD and detail view
- Create tasks with: title, description (block editor), status, priority, assignee, labels, due date, estimate
- Task detail page/modal with all fields editable inline
- Subtasks (create, reorder, complete)
- Comments on tasks (block editor, @mentions)
- Activity log on tasks (status changes, assignments, edits)
- Bulk actions: multi-select tasks, bulk update status/assignee/priority

#### Issue #6: Kanban board view
- Columns = statuses (drag-and-drop between columns)
- Cards show: title, priority badge, assignee avatar, label dots, subtask count
- Create task inline from any column
- Filter bar: assignee, priority, label, due date
- Group by: status (default), priority, assignee, label
- Optimistic drag-and-drop with SSE sync

#### Issue #7: List and table views
- List view: compact list with inline-editable fields (title, status, priority, assignee, due date)
- Table view: spreadsheet-style with sortable columns, resizable columns, inline editing
- Both views share the same filter/sort/group system as kanban
- Bulk selection and bulk actions
- Column visibility toggle (show/hide columns)

#### Issue #8: Cycles (sprints)
- Create cycles with start/end dates
- Add tasks to cycles (drag from backlog or assign in task detail)
- Cycle progress view: tasks by status, burn-down style progress bar
- Active cycle view: filtered kanban/list showing only current cycle tasks
- Cycle history: completed cycles with summary (completed vs incomplete tasks)
- Auto-move incomplete tasks to next cycle option

### Phase 3: Knowledgebase (Issues #9-#11)

#### Issue #9: Block editor (Tiptap) integration
- Tiptap editor with extensions: paragraph, heading (h1-h3), bold, italic, strikethrough, code, link
- Block types: bulleted list, numbered list, to-do list, code block (with syntax highlighting), quote, callout, divider, image upload, table, toggle (collapsible)
- Slash commands (type "/" to insert block types)
- Toolbar for formatting (hidden by default, appears on text selection)
- Drag-and-drop block reordering
- Keyboard shortcuts for all formatting (Cmd+B, Cmd+I, etc.)
- JSON serialization to PostgreSQL JSONB column

#### Issue #10: Wiki pages and navigation
- Create/edit/delete wiki pages within a project
- Page hierarchy: pages can have sub-pages (tree structure, displayed in sidebar)
- Page metadata: title, icon (emoji picker), cover image, creator, last editor, last edited timestamp
- Breadcrumb navigation for nested pages
- Move pages (reparent in tree)
- Page templates: create from template, save page as template
- Verification status: unverified, verified (with expiry date), stale

#### Issue #11: Wiki search and linking
- Full-text search across all wiki pages (PostgreSQL tsvector + pg_trgm)
- Inline page linking: type [[ to search and link to another page
- @mentions: type @ to reference a team member, task, or page
- Backlinks: each page shows "pages that link to this page"
- Recent pages: sidebar section showing recently viewed/edited pages
- Favorites: star pages for quick access

### Phase 4: Real-time & Polish (Issues #12-#14)

#### Issue #12: Real-time updates (SSE)
- SSE endpoint for project-level updates
- Live task board: when any user changes a task, all viewers see the change instantly
- Live wiki editing indicator: "User X is editing this page" (not collaborative editing -- just awareness)
- Connection management: auto-reconnect on disconnect, exponential backoff
- Optimistic UI: update client immediately, reconcile with server response

#### Issue #13: Notifications and activity feed
- In-app notification center (bell icon in top bar)
- Notification types: assigned to task, mentioned in comment/page, task status changed, comment on your task, cycle starting/ending
- Mark as read/unread, mark all as read
- Notification preferences: per-type toggle (in-app on/off)
- Project activity feed: chronological list of all actions in a project

#### Issue #14: Global search and command palette
- Cmd+K command palette with fuzzy search
- Search scope: tasks (by title, description), wiki pages (by title, content), projects, team members
- Recent items section (last 5 visited tasks/pages)
- Quick actions: create task, create page, navigate to project, change theme
- Keyboard navigation: arrow keys to select, Enter to execute
- Result grouping: Tasks, Pages, Projects, Members, Actions
