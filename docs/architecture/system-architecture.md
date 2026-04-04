# Workbase -- System Architecture

## Overview

Workbase is a lightweight project management system with an integrated knowledgebase, combining the best features of ClickUp (task management power), Linear (speed and keyboard-first UX), and Notion (block-based knowledge management). It targets small-to-medium teams who need project execution and documentation in one tool.

## Feature Spec

### Core Project Management

Inspired by Linear's speed-first philosophy and ClickUp's flexibility:

- **Projects**: Organize work into projects with descriptions, icons, and team members
- **Tasks**: Create, assign, prioritize, and track tasks with custom statuses
- **Board View**: Kanban-style drag-and-drop boards (like Linear/Trello)
- **List View**: Sortable, filterable table view (like ClickUp list view)
- **Custom Statuses**: Configurable per-project workflow states (Backlog, Todo, In Progress, In Review, Done)
- **Priority Levels**: Urgent, High, Medium, Low, None (Linear-style)
- **Labels/Tags**: Color-coded labels for categorization
- **Assignees**: Assign tasks to team members, multiple assignees supported
- **Due Dates**: Date picker with overdue highlighting
- **Task Comments**: Threaded comments with rich text and @mentions
- **Activity Log**: Full audit trail of changes on every task
- **Subtasks**: Nested checklist items within tasks

### Knowledgebase (Notion-style)

- **Block-based Editor**: Rich text editing with slash commands
  - Headings (H1-H3), paragraphs, bullet lists, numbered lists
  - Code blocks with syntax highlighting
  - Callout blocks (info, warning, tip)
  - Dividers, toggle blocks, quote blocks
  - Tables
  - Task lists (checkboxes)
  - Image embeds
- **Nested Pages**: Infinite nesting with breadcrumb navigation
- **Page Tree Sidebar**: Hierarchical page browser with drag-to-reorder
- **Page Icons**: Emoji or uploaded icon per page
- **Templates**: Reusable page templates (meeting notes, project brief, etc.)

### Dashboard

- **Overview Cards**: Tasks by status, overdue count, recently updated
- **My Tasks**: Personal task list filtered to current user
- **Recent Activity**: Team-wide activity feed
- **Quick Actions**: Create task, create page, search (keyboard shortcut)

### Search and Filtering

- **Global Search**: Search across tasks and pages (Cmd+K)
- **Task Filters**: Filter by status, assignee, priority, label, due date, project
- **Saved Filters/Views**: Save filter combinations as named views

### Authentication and Teams

- **Email/Password Auth**: Register, login, password reset
- **Workspaces**: Multi-tenant workspace isolation
- **Roles**: Owner, Admin, Member (RBAC)
- **Invite System**: Invite by email with role selection

## Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Framework** | Next.js 15 (App Router) | Full-stack React, server components for fast loads, API routes, mature ecosystem |
| **Language** | TypeScript (strict) | Type safety across full stack |
| **Database** | PostgreSQL | Relational integrity for task relationships, JSON columns for block content |
| **ORM** | Prisma | Type-safe queries, migrations, excellent DX |
| **Auth** | NextAuth.js v5 (Auth.js) | Battle-tested, supports credentials + OAuth |
| **Rich Text** | Tiptap (ProseMirror) | Extensible block editor, JSON output, Notion-like slash commands |
| **UI Components** | shadcn/ui + Radix | Accessible, composable, no vendor lock-in |
| **Styling** | Tailwind CSS | Utility-first, consistent design tokens |
| **State/Fetching** | TanStack Query + Zustand | Server state caching + lightweight client state |
| **Validation** | Zod | Runtime + compile-time schema validation |
| **Drag & Drop** | @dnd-kit | Accessible, performant kanban board interactions |
| **Testing** | Vitest + Playwright | Unit/integration + E2E |
| **Linting** | ESLint + Prettier | Code quality and formatting |

## Data Model

### Core Entities

```
Workspace
  ├── Members (User ↔ Workspace with Role)
  ├── Projects
  │     ├── Tasks
  │     │     ├── Comments
  │     │     ├── Labels (many-to-many)
  │     │     ├── Subtasks
  │     │     └── Activity Log
  │     └── Statuses (ordered, per-project)
  └── Pages (Knowledgebase)
        ├── Content (Tiptap JSON)
        └── Child Pages (self-referencing)
```

### Key Tables

| Table | Key Columns | Notes |
|-------|------------|-------|
| `user` | id, email, name, password_hash, avatar_url | Auth target |
| `workspace` | id, name, slug, created_by | Multi-tenant root |
| `workspace_member` | workspace_id, user_id, role | RBAC: owner/admin/member |
| `project` | id, workspace_id, name, description, icon, created_by | Groups tasks |
| `status` | id, project_id, name, color, position | Ordered workflow states |
| `task` | id, project_id, status_id, title, description, priority, assignee_id, due_date, position | Core work item |
| `label` | id, workspace_id, name, color | Workspace-wide tags |
| `task_label` | task_id, label_id | Many-to-many join |
| `subtask` | id, task_id, title, completed, position | Checklist items |
| `comment` | id, task_id, author_id, content, created_at | Rich text comments |
| `activity` | id, task_id, user_id, action, field, old_value, new_value, created_at | Audit trail |
| `page` | id, workspace_id, parent_id, title, icon, content (jsonb), position, created_by | Knowledgebase pages |
| `invite` | id, workspace_id, email, role, token, expires_at | Pending invites |

### Indexes

- `task`: (project_id, status_id), (assignee_id), (due_date), GIN on title for search
- `page`: (workspace_id, parent_id), GIN on title + content for search
- `activity`: (task_id, created_at)

## API Structure

All API routes under `/api/` using Next.js Route Handlers.

### Auth
- `POST /api/auth/register` -- Create account
- `POST /api/auth/login` -- Sign in
- `POST /api/auth/logout` -- Sign out
- `GET /api/auth/me` -- Current user

### Workspaces
- `POST /api/workspaces` -- Create workspace
- `GET /api/workspaces` -- List user's workspaces
- `PATCH /api/workspaces/:id` -- Update workspace
- `POST /api/workspaces/:id/invite` -- Invite member
- `GET /api/workspaces/:id/members` -- List members
- `PATCH /api/workspaces/:id/members/:userId` -- Update role
- `DELETE /api/workspaces/:id/members/:userId` -- Remove member

### Projects
- `POST /api/projects` -- Create project
- `GET /api/projects` -- List projects in workspace
- `GET /api/projects/:id` -- Get project detail
- `PATCH /api/projects/:id` -- Update project
- `DELETE /api/projects/:id` -- Delete project

### Statuses
- `GET /api/projects/:id/statuses` -- List statuses
- `POST /api/projects/:id/statuses` -- Create status
- `PATCH /api/statuses/:id` -- Update status (name, color, position)
- `DELETE /api/statuses/:id` -- Delete status

### Tasks
- `POST /api/tasks` -- Create task
- `GET /api/tasks` -- List/filter tasks (query params: project, status, assignee, priority, label, due)
- `GET /api/tasks/:id` -- Get task detail with comments and activity
- `PATCH /api/tasks/:id` -- Update task (any field)
- `DELETE /api/tasks/:id` -- Delete task
- `PATCH /api/tasks/:id/position` -- Reorder task (board drag-and-drop)

### Subtasks
- `POST /api/tasks/:id/subtasks` -- Add subtask
- `PATCH /api/subtasks/:id` -- Toggle/update subtask
- `DELETE /api/subtasks/:id` -- Remove subtask

### Comments
- `POST /api/tasks/:id/comments` -- Add comment
- `PATCH /api/comments/:id` -- Edit comment
- `DELETE /api/comments/:id` -- Delete comment

### Labels
- `GET /api/labels` -- List workspace labels
- `POST /api/labels` -- Create label
- `PATCH /api/labels/:id` -- Update label
- `DELETE /api/labels/:id` -- Delete label

### Pages (Knowledgebase)
- `POST /api/pages` -- Create page
- `GET /api/pages` -- List pages (tree structure)
- `GET /api/pages/:id` -- Get page with content
- `PATCH /api/pages/:id` -- Update page (title, content, icon, position, parent)
- `DELETE /api/pages/:id` -- Delete page (and children)

### Search
- `GET /api/search?q=term` -- Global search across tasks and pages

### Activity
- `GET /api/tasks/:id/activity` -- Task activity log
- `GET /api/activity` -- Workspace-wide recent activity

## Key Components

### Frontend Pages

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | Landing/redirect | Redirect to workspace or login |
| `/login` | LoginPage | Email/password auth |
| `/register` | RegisterPage | Account creation |
| `/w/:slug` | DashboardPage | Workspace dashboard with overview cards |
| `/w/:slug/projects` | ProjectsPage | Project list |
| `/w/:slug/projects/:id` | ProjectBoardPage | Kanban board view |
| `/w/:slug/projects/:id/list` | ProjectListPage | Table/list view |
| `/w/:slug/tasks/:id` | TaskDetailPage | Full task detail (modal or page) |
| `/w/:slug/kb` | KnowledgebasePage | Page tree + editor |
| `/w/:slug/kb/:id` | PageEditorPage | Individual page with Tiptap editor |
| `/w/:slug/settings` | SettingsPage | Workspace settings, members, invites |

### Shared Components

- `AppShell` -- Sidebar + header layout with workspace navigation
- `KanbanBoard` -- Drag-and-drop columns with task cards
- `TaskCard` -- Compact task display (title, priority, assignee avatar, labels)
- `TaskDetailPanel` -- Slide-over or modal with full task editing
- `BlockEditor` -- Tiptap editor with slash commands, toolbar, and block menu
- `PageTree` -- Recursive sidebar tree for knowledgebase navigation
- `CommandPalette` -- Cmd+K search and quick actions
- `FilterBar` -- Composable filter chips for task views
- `MemberAvatar` -- User avatar with tooltip

## Design Principles

1. **Speed first** (Linear philosophy): Keyboard shortcuts everywhere, optimistic updates, instant transitions
2. **Block-based content** (Notion philosophy): All rich content is blocks — composable, reorderable, extensible
3. **Sensible defaults, full customization**: Works great out of the box, but statuses, labels, and views are all customizable
4. **Workspace isolation**: Complete data separation between workspaces for security and clarity
5. **Mobile-responsive**: Every view works at 375px+ with touch-friendly targets
